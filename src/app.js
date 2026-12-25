import { MISSION_01 } from './content/mission01.js';
import { Battle } from './game/battle.js';
import { cellsInRange, keyOf, pathFrom } from './core/grid.js';
import { RULES, describeReason, hasLineOfSight } from './core/rules.js';
import { IsometricRenderer } from './render/renderer.js';
import { resolveWeaponFx, tracerLayout } from './render/weaponFx.js';
import { AudioKit } from './audio/audio.js';
import { Hud } from './ui/hud.js';
import { SaveRepository, createSaveEnvelope } from './game/save.js';

const sleep = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

const PLAYER_MODES = new Set(['move', 'attack', 'ability']);

class BlackRelayApp {
  constructor() {
    const app = this;
    this.level = MISSION_01;
    let storage = null;
    try {
      storage = window.localStorage;
    } catch {
      // Storage can be unavailable in private or restricted browser contexts.
    }
    this.saveRepository = new SaveRepository(storage);
    this.saveTimer = null;
    this.savedEnvelope = this.saveRepository.read(this.level.id);
    this.audio = new AudioKit();
    this.canvas = document.getElementById('map-canvas');
    this.shell = document.getElementById('map-shell');
    this.renderer = new IsometricRenderer(this.canvas, this.level);
    this.hud = new Hud(this.level, {
      onStart: () => {
        void this.beginBattle();
      },
      onContinue: () => this.continueBattle(),
      onSelectUnit: (unitId) => this.selectUnit(unitId),
      onInspect: (unitId) => this.inspectUnit(unitId),
      onShowPopover: (unitId, anchor) => this.showUnitPopover(unitId, anchor),
      onCapture: (deviceId) => {
        void this.performCapture(deviceId);
      },
      onMode: (mode) => this.setMode(mode),
      onView: (view) => this.setView(view),
      onOverwatch: () => {
        void this.performOverwatch();
      },
      onBrace: () => {
        void this.performBrace();
      },
      onStance: () => {
        void this.performToggleStance();
      },
      onCycleMode: () => {
        void this.cycleFireMode();
      },
      onAscend: () => {
        void this.performRoofMove('ascend');
      },
      onDescend: () => {
        void this.performRoofMove('descend');
      },
      onReload: () => {
        void this.performReload();
      },
      onLoadout: (kind, value) => {
        void this.performLoadout(kind, value);
      },
      onEndTurn: () => {
        void this.endTurn();
      },
      onSoundToggle: () => this.toggleSound(),
      onRestart: () => this.restartBattle(),
    });

    try {
    this.battle = this.savedEnvelope
        ? this.createBattle({ snapshot: this.savedEnvelope.battle })
        : this.createBattle();
    } catch (error) {
      console.warn('[black-relay] saved game could not be restored', error);
      this.saveRepository.clear();
      this.savedEnvelope = null;
      this.battle = this.createBattle();
    }
    this.battle.setOnStateChange(() => this.scheduleSave());
    this.renderer.setBattle(this.battle);
    this.hud.setBattle(this.battle);
    this.hud.setSoundMuted(this.audio.muted);

    this.selectedId = null;
    this.inspectId = null;
    this.mode = 'move';
    this.busy = false;
    this.launching = false;
    this.hint = null;
    this.hintTone = '';
    this.hintTimer = null;
    this.resultShown = false;
    this.storyPlayed = false;
    this.reachableMap = null;
    this.hover = { cell: null, unit: null, preview: null };
    this.hoverSignature = '';
    this.hoverPoint = null;
    this.pointer = {
      active: false,
      id: null,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      dragged: false,
    };
    this.lastUnitClick = null;

    if (this.savedEnvelope) {
      this.renderer.restoreView(this.savedEnvelope.ui?.view);
      this.selectedId = this.battle.getUnitById(this.savedEnvelope.ui?.selectedId)?.alive
        ? this.savedEnvelope.ui.selectedId
        : this.battle.getPlayerUnits().find((unit) => unit.alive)?.id ?? null;
      this.mode = this.savedEnvelope.ui?.mode ?? 'move';
      this.resultShown = this.battle.phase === 'ended';
      for (const entry of this.battle.logs.slice(-90)) this.hud.appendLog(entry);
      if (this.battle.phase === 'ended') this.hud.showResult(this.battle.endState);
    }
    this.hud.setContinueAvailable(Boolean(this.savedEnvelope));

    this._bindEvents();
    window.addEventListener('pagehide', () => this.persistSave());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.persistSave();
    });
    this._bindResize();
    this._startRenderLoop();
    this.updateHud();
    this.syncHighlights();

    this.debug = {
      app: this,
      get battle() {
        return app.battle;
      },
      get renderer() {
        return app.renderer;
      },
      get hud() {
        return app.hud;
      },
      start: () => this.beginBattle(),
      endTurn: () => this.endTurn(),
      select: (id) => this.selectUnit(id),
      inspect: (id) => this.inspectUnit(id),
      popover: (id, anchor = null) => this.showUnitPopover(id, anchor),
      mode: (mode) => this.setMode(mode),
      rotate: (direction) => this.rotateView(direction),
      overwatch: () => this.performOverwatch(),
      brace: () => this.performBrace(),
      stance: () => this.performToggleStance(),
      cycleMode: () => this.cycleFireMode(),
      ascend: (x, y) => this.performRoofMove('ascend', x == null ? null : { x, y }),
      descend: (x, y) => this.performRoofMove('descend', x == null ? null : { x, y }),
      reload: () => this.performReload(),
      loadout: (kind, value) => this.performLoadout(kind, value),
    };
    // A stable handle for browser-console debugging and screenshot checks.
    window.__BLACK_RELAY__ = this.debug;
  }

  createBattle({ snapshot = null } = {}) {
    return new Battle(this.level, {
      ...(snapshot ? { seed: snapshot.seed, snapshot } : {}),
      onEvent: (event) => this.handleEvent(event),
    });
  }

  scheduleSave() {
    if (!this.saveRepository || !this.battle) return;
    window.clearTimeout(this.saveTimer);
    if (this.busy || this.launching || !['player', 'ended'].includes(this.battle.phase)) {
      return;
    }
    this.saveTimer = window.setTimeout(() => {
      if (this.busy || this.launching || !['player', 'ended'].includes(this.battle?.phase)) return;
      this.persistSave();
    }, 180);
  }

  persistSave() {
    if (
      !this.battle ||
      this.busy ||
      this.launching ||
      !['player', 'ended'].includes(this.battle.phase)
    ) {
      return false;
    }
    try {
      const envelope = createSaveEnvelope(this.level.id, this.battle, {
        selectedId: this.selectedId,
        mode: this.mode,
        view: this.renderer.saveView(),
      });
      const ok = this.saveRepository.write(envelope);
      if (ok) this.savedEnvelope = envelope;
      return ok;
    } catch (error) {
      console.warn('[black-relay] autosave failed', error);
      return false;
    }
  }

  continueBattle() {
    const envelope = this.saveRepository.read(this.level.id);
    if (!envelope) {
      this.saveRepository.clear();
      this.savedEnvelope = null;
      this.hud.setContinueAvailable(false);
      this.toast('存档缺失或版本不兼容，请重新开始任务。', 'warn');
      return;
    }
    try {
      window.clearTimeout(this.saveTimer);
      this.savedEnvelope = envelope;
      this.battle = this.createBattle({ snapshot: envelope.battle });
      this.battle.setOnStateChange(() => this.scheduleSave());
      this.selectedId = this.battle.getUnitById(envelope.ui?.selectedId)?.alive
        ? envelope.ui.selectedId
        : this.battle.getPlayerUnits().find((unit) => unit.alive)?.id ?? null;
      this.inspectId = null;
      this.mode = ['move', 'attack', 'ability'].includes(envelope.ui?.mode)
        ? envelope.ui.mode
        : 'move';
      this.busy = false;
      this.launching = false;
      this.resultShown = this.battle.phase === 'ended';
      this.renderer.setBattle(this.battle);
      this.renderer.restoreView(envelope.ui?.view);
      this.hud.setBattle(this.battle);
      for (const entry of this.battle.logs.slice(-90)) this.hud.appendLog(entry);
      this.hud.hideIntro();
      this.hud.setContinueAvailable(false);
      this.refreshHover();
      this.updateHud();
      this.syncHighlights();
      if (this.battle.phase === 'ended') {
        this.hud.showResult(this.battle.endState);
      } else {
        this.toast(`已恢复第 ${this.battle.round} 回合 // 存档已载入`, 'good');
      }
    } catch (error) {
      console.error('[black-relay] save restore failed', error);
      this.saveRepository.clear();
      this.savedEnvelope = null;
      this.hud.setContinueAvailable(false);
      this.toast('存档损坏或与当前任务不兼容，请重新开始。', 'bad');
    }
  }

  _bindEvents() {
    this.canvas.addEventListener('pointerdown', (event) => this.onPointerDown(event));
    this.canvas.addEventListener('pointermove', (event) => this.onPointerMove(event));
    this.canvas.addEventListener('pointerup', (event) => this.onPointerUp(event));
    this.canvas.addEventListener('pointercancel', () => this.cancelPointer());
    this.canvas.addEventListener('pointerleave', () => {
      if (!this.pointer.active) this.clearHover();
    });
    this.canvas.addEventListener('wheel', (event) => this.onWheel(event), {
      passive: false,
    });
    this.canvas.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      if (this._blockedByOverlay()) return;
      const point = this._localPoint(event);
      const pick = this.renderer.pick(point.x, point.y);
      if (pick.unit?.alive) this.inspectUnit(pick.unit.id);
    });
    document.addEventListener('pointerdown', (event) => {
      if (!event.target.closest('.unit-popover')) this.hud.hideUnitPopover();
    });
    window.addEventListener('keydown', (event) => this.onKeyDown(event));
    window.addEventListener('blur', () => this.cancelPointer());
  }

  _bindResize() {
    const resize = () => {
      this.renderer.resize();
      if (this.hoverPoint) this.updateHoverAt(this.hoverPoint.x, this.hoverPoint.y, true);
      this.syncHighlights();
    };
    if ('ResizeObserver' in window) {
      this.resizeObserver = new ResizeObserver(resize);
      this.resizeObserver.observe(this.shell);
    }
    window.addEventListener('resize', resize);
  }

  _startRenderLoop() {
    const frame = (now) => {
      this.renderer.updateUnits(now);
      this.renderer.draw(now);
      this.raf = window.requestAnimationFrame(frame);
    };
    this.raf = window.requestAnimationFrame(frame);
  }

  _blockedByOverlay() {
    return (
      this.hud.isIntroOpen() ||
      this.hud.isBriefingOpen() ||
      this.hud.isStoryOpen() ||
      this.hud.isHelpOpen() ||
      this.hud.isResultOpen()
    );
  }

  _localPoint(event) {
    const rect = this.canvas.getBoundingClientRect();
    const width = this.renderer.width || this.canvas.clientWidth || rect.width;
    const height = this.renderer.height || this.canvas.clientHeight || rect.height;
    return {
      x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * width,
      y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * height,
    };
  }

  onPointerDown(event) {
    if (event.button !== 0 || this._blockedByOverlay()) return;
    this.hud.hideUnitPopover();
    this.hud.lastRosterClick = null;
    const point = this._localPoint(event);
    this.pointer = {
      active: true,
      id: event.pointerId,
      startX: point.x,
      startY: point.y,
      lastX: point.x,
      lastY: point.y,
      dragged: false,
    };
    this.canvas.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  }

  onPointerMove(event) {
    if (this._blockedByOverlay()) return;
    const point = this._localPoint(event);
    this.hoverPoint = point;
    if (this.pointer.active) {
      const dx = point.x - this.pointer.lastX;
      const dy = point.y - this.pointer.lastY;
      const distance = Math.hypot(
        point.x - this.pointer.startX,
        point.y - this.pointer.startY,
      );
      if (!this.pointer.dragged && distance > 5) {
        this.pointer.dragged = true;
        this.lastUnitClick = null;
        this.clearHover();
        this.canvas.style.cursor = 'grabbing';
      }
      if (this.pointer.dragged) {
        this.renderer.pan(dx, dy);
        this.pointer.lastX = point.x;
        this.pointer.lastY = point.y;
        this.scheduleSave();
        return;
      }
      this.pointer.lastX = point.x;
      this.pointer.lastY = point.y;
    }
    this.updateHoverAt(point.x, point.y);
  }

  onPointerUp(event) {
    if (!this.pointer.active) return;
    const point = this._localPoint(event);
    const wasDragged = this.pointer.dragged;
    this.canvas.releasePointerCapture?.(event.pointerId);
    this.cancelPointer();
    this.hoverPoint = point;
    if (!wasDragged) {
      const anchor = {
        x: event.clientX,
        y: event.clientY,
      };
      const pick = this.renderer.pick(point.x, point.y);
      const doubleClick = this._registerUnitClick(pick.unit, anchor);
      const outcome = this.handleMapClick(point.x, point.y, anchor);
      if (doubleClick && (outcome === 'select' || outcome === 'inspect')) {
        this.showUnitPopover(pick.unit, anchor);
      }
    } else {
      this.updateHoverAt(point.x, point.y, true);
    }
    this.syncCursor();
  }

  cancelPointer() {
    if (this.pointer.active && this.canvas.hasPointerCapture?.(this.pointer.id)) {
      try {
        this.canvas.releasePointerCapture(this.pointer.id);
      } catch {
        /* pointer already released */
      }
    }
    this.pointer.active = false;
    this.pointer.id = null;
    this.pointer.dragged = false;
  }

  onWheel(event) {
    if (this._blockedByOverlay()) return;
    event.preventDefault();
    const point = this._localPoint(event);
    const factor = Math.exp(-event.deltaY * 0.0015);
    this.renderer.zoomAt(point.x, point.y, factor);
    this.hoverPoint = point;
    this.updateHoverAt(point.x, point.y, true);
    this.syncHighlights();
    this.scheduleSave();
  }

  updateHoverAt(x, y, force = false) {
    if (!this.battle || this._blockedByOverlay()) return;
    const pick = this.renderer.pick(x, y);
    const preview =
      this.selectedId &&
      this.battle.isEnemyUnit(pick.unit) &&
      this.mode === 'attack' &&
      this.battle.phase === 'player' &&
      !this.busy
        ? this.makePreview(this.battle.getUnitById(this.selectedId), pick.unit)
        : null;
    const signature = [
      pick.cell?.x ?? '-',
      pick.cell?.y ?? '-',
      pick.unit?.id ?? '-',
      this.selectedId ?? '-',
      this.mode,
      preview?.profile?.chance ?? '-',
      preview?.valid ?? '-',
    ].join('|');
    if (!force && signature === this.hoverSignature) return;
    this.hoverSignature = signature;
    this.hover = { cell: pick.cell, unit: pick.unit, preview };
    this.syncHighlights();
    this.hud.updateHover(this.state());
    this.syncCursor();
  }

  clearHover() {
    if (
      !this.hover.cell &&
      !this.hover.unit &&
      !this.hover.preview &&
      this.hoverSignature === 'clear'
    ) {
      return;
    }
    this.hover = { cell: null, unit: null, preview: null };
    this.hoverSignature = 'clear';
    this.syncHighlights();
    this.hud.updateHover(this.state());
    this.syncCursor();
  }

  refreshHover() {
    if (this.hoverPoint) this.updateHoverAt(this.hoverPoint.x, this.hoverPoint.y, true);
  }

  syncCursor() {
    if (this.pointer.dragged) {
      this.canvas.style.cursor = 'grabbing';
      return;
    }
    if (this.pointer.active) {
      this.canvas.style.cursor = 'grabbing';
      return;
    }
    if (this.hover.unit?.side === 'player') {
      this.canvas.style.cursor = 'pointer';
      return;
    }
    if (
      this.mode === 'attack' &&
      this.battle?.isEnemyUnit(this.hover.unit) &&
      this.battle?.phase === 'player'
    ) {
      this.canvas.style.cursor = this.hover.preview?.valid ? 'crosshair' : 'not-allowed';
      return;
    }
    if (
      this.hover.cell &&
      (this.mode === 'move' || this.mode === 'ability') &&
      this.battle?.phase === 'player' &&
      !this.busy
    ) {
      this.canvas.style.cursor = 'pointer';
      return;
    }
    this.canvas.style.cursor = 'grab';
  }

  makePreview(attacker, target) {
    if (!attacker || !target) return null;
    const profile = this.battle.getAttackProfile(attacker, target);
    return {
      unit: target,
      profile,
      valid: profile.valid,
      message: profile.valid ? null : describeReason(profile.reason),
    };
  }

  selectUnit(unitId) {
    if (!this.battle || this.busy) return;
    if (this.battle.phase !== 'player') {
      this.toast(
        this.battle.phase === 'enemy' ? '敌军行动中，暂时无法切换指挥。' : '行动尚未开始。',
        'warn',
      );
      return;
    }
    const unit = this.battle.getUnitById(unitId);
    if (!unit || !unit.alive || unit.side !== 'player') return;
    this.hud.hideUnitPopover();
    this.selectedId = unit.id;
    this.inspectId = null;
    this.mode = this.defaultMode(unit);
    this.hint = null;
    this.hintTone = '';
    this.audio.select();
    this.refreshHover();
    this.updateHud();
    this.syncHighlights();
  }

  inspectUnit(unitId) {
    if (!this.battle) return;
    const unit = this.battle.getUnitById(unitId);
    if (!unit || !unit.alive) return;
    this.hud.hideUnitPopover();
    this.inspectId = unit.id;
    this.audio.select();
    this.refreshHover();
    this.updateHud();
    this.syncHighlights();
  }

  /**
   * Track two quick clicks on the same living unit. A single click only
   * selects / inspects; the second click opens the observation snapshot.
   */
  _registerUnitClick(unit, anchor) {
    if (!unit?.alive) {
      this.lastUnitClick = null;
      return false;
    }
    const now = window.performance.now();
    const last = this.lastUnitClick;
    const isDouble = Boolean(
      last &&
        last.unitId === unit.id &&
        now - last.time <= 360 &&
        Math.hypot(anchor.x - last.x, anchor.y - last.y) <= 10,
    );
    this.lastUnitClick = isDouble
      ? null
      : { unitId: unit.id, time: now, x: anchor.x, y: anchor.y };
    return isDouble;
  }

  showUnitPopover(unitOrId, anchor = null) {
    if (!this.battle || this.busy || this.battle.phase !== 'player') return false;
    const unit =
      typeof unitOrId === 'string'
        ? this.battle.getUnitById(unitOrId)
        : unitOrId;
    if (!unit?.alive) return false;
    this.hud.showUnitPopover(unit, this.battle, anchor);
    return true;
  }

  defaultMode(unit) {
    if (!unit || unit.ap <= 0) return 'move';
    if (!unit.hasMoved) return 'move';
    if (!unit.hasAttacked) return 'attack';
    if (unit.ability && unit.cooldown <= 0) return 'ability';
    return 'move';
  }

  modeAfterAction(unit, action) {
    if (!unit?.alive || unit.ap <= 0) return 'move';
    if (action === 'move' && !unit.hasAttacked) return 'attack';
    if (action === 'attack' && !unit.hasMoved) return 'move';
    if (!unit.hasAttacked) return 'attack';
    if (!unit.hasMoved) return 'move';
    if (unit.ability && unit.cooldown <= 0) return 'ability';
    return 'move';
  }

  setMode(mode) {
    if (!PLAYER_MODES.has(mode)) return;
    const unit = this.battle?.getUnitById(this.selectedId);
    if (!this.battle || !unit?.alive) {
      this.toast('先选择一支人类小队。', 'warn');
      return;
    }
    if (this.battle.phase !== 'player' || this.busy) {
      this.toast('当前无法变更行动模式。', 'warn');
      return;
    }
    if (mode === 'move' && unit.hasMoved) {
      this.toast('该单位本回合已经移动。', 'warn');
      return;
    }
    if (mode === 'attack' && unit.hasAttacked) {
      this.toast('该单位本回合已经开火。', 'warn');
      return;
    }
    if (mode === 'ability') {
      if (!unit.ability) {
        this.toast('该单位没有可用技能。', 'warn');
        return;
      }
      if (unit.cooldown > 0) {
        this.toast(`技能冷却中：还需 ${unit.cooldown} 回合。`, 'warn');
        return;
      }
      if (unit.ap < 1) {
        this.toast('行动点不足，无法释放技能。', 'warn');
        return;
      }
    }
    this.mode = mode;
    this.hint = null;
    this.hintTone = '';
    this.audio.click();
    this.refreshHover();
    this.updateHud();
    this.syncHighlights();
  }

  setView(view) {
    if (view === 'fit') {
      this.renderer.resetView();
      this.audio.click();
    } else if (view === 'rotate-left' || view === 'rotate-right') {
      this.rotateView(view === 'rotate-left' ? -1 : 1);
      return;
    } else if (view === 'in') {
      this.renderer.zoomAt(this.renderer.width / 2, this.renderer.height / 2, 1.18);
    } else if (view === 'out') {
      this.renderer.zoomAt(this.renderer.width / 2, this.renderer.height / 2, 1 / 1.18);
    }
    this.refreshHover();
    this.syncHighlights();
    this.scheduleSave();
  }

  rotateView(direction) {
    if (!this.renderer) return;
    this.renderer.rotate(direction);
    this.hud.hideUnitPopover();
    this.lastUnitClick = null;
    this.audio.click();
    this.refreshHover();
    this.scheduleSave();
  }

  handleMapClick(x, y, anchor = null) {
    if (!this.battle || this.busy) {
      if (this.busy) this.toast('指令执行中，请等待链路回传。', 'warn');
      return 'busy';
    }
    if (this.battle.phase !== 'player') {
      this.toast(
        this.battle.phase === 'enemy'
          ? '敌军行动中。'
          : this.battle.phase === 'ended'
            ? '行动已结束。'
            : '请先建立战术链路。',
        'warn',
      );
      return 'blocked';
    }
    const pick = this.renderer.pick(x, y);
    const selected = this.battle.getUnitById(this.selectedId);
    const unit = pick.unit;

    if (this.mode === 'ability' && selected?.alive && selected.ability) {
      const targetType = selected.ability.target;
      if (targetType === 'enemy' && this.battle.isEnemyUnit(unit) && unit.alive) {
        void this.performAbility(selected, unit);
        return 'command';
      }
      if (targetType === 'ally' && unit?.side === 'player' && unit.alive) {
        void this.performAbility(selected, unit);
        return 'command';
      }
      if (targetType === 'tile' && pick.cell) {
        void this.performAbility(selected, pick.cell);
        return 'command';
      }
    }

    if (unit?.side === 'player' && unit.alive) {
      this.selectUnit(unit.id);
      return 'select';
    }

    if (this.battle.isEnemyUnit(unit) && unit.alive && this.mode !== 'attack') {
      this.inspectUnit(unit.id);
      return 'inspect';
    }

    if (!selected?.alive) {
      this.flashHint('先选择一支人类小队，再下达指令。', 'bad');
      return 'none';
    }

    const roofKind = this.roofMoveAt(pick.cell);
    if (roofKind) {
      void this.performRoofMove(roofKind, pick.cell);
      return 'command';
    }

    if (this.mode === 'attack') {
      if (this.battle.isEnemyUnit(unit) && unit.alive) {
        void this.performAttack(selected, unit);
        return 'command';
      } else {
        this.flashHint('攻击模式：点击射程内的敌方单位。', 'warn');
      }
      return 'none';
    }

    if (this.mode === 'move') {
      if (!pick.cell) return 'none';
      const nodes = this.battle.reachable(selected);
      const node = nodes.get(keyOf(pick.cell.x, pick.cell.y));
      if (!node || node.cost <= 0) {
        this.flashHint('该格不可达，或已被占据。', 'bad');
        this.audio.error();
        return 'none';
      }
      void this.performMove(selected, pick.cell);
      return 'command';
    }

    if (this.mode === 'ability') {
      this.flashHint('技能模式：选择一个有效目标。', 'warn');
    }
    return 'none';
  }

  async performMove(unit, destination) {
    if (!unit || this.busy || this.battle.phase !== 'player') return;
    this.busy = true;
    this.hint = null;
    this.hintTone = '';
    this.updateHud();
    this.syncHighlights();
    let result;
    try {
      result = await this.battle.moveUnit(unit, destination);
    } catch (error) {
      console.error('[black-relay] move failed', error);
      result = { ok: false, reason: 'INVALID_TARGET' };
    }
    if (!result.ok) {
      this.busy = false;
      this.flashHint(describeReason(result.reason), 'bad');
      this.audio.error();
      this.syncHighlights();
      return;
    }
    if (this.battle.endState) {
      this.busy = false;
      this.syncHighlights();
      return;
    }
    this.busy = false;
    this.mode = this.modeAfterAction(unit, 'move');
    this.refreshHover();
    this.updateHud();
    this.syncHighlights();
  }

  async performAttack(attacker, target) {
    if (!attacker || !target || this.busy || this.battle.phase !== 'player') return;
    const preview = this.makePreview(attacker, target);
    if (!preview?.valid) {
      this.flashHint(
        preview?.message ?? '无法建立射击解算。',
        'bad',
      );
      this.audio.error();
      return;
    }
    this.busy = true;
    this.hint = null;
    this.hintTone = '';
    this.audio.click();
    this.updateHud();
    this.syncHighlights();
    let result;
    try {
      result = await this.battle.attack(attacker, target);
    } catch (error) {
      console.error('[black-relay] attack failed', error);
      result = { ok: false, reason: 'INVALID_TARGET' };
    }
    if (!result.ok) {
      this.busy = false;
      this.flashHint(describeReason(result.reason), 'bad');
      this.audio.error();
      this.syncHighlights();
      return;
    }
    if (this.battle.endState) {
      this.busy = false;
      this.syncHighlights();
      return;
    }
    this.busy = false;
    this.mode = this.modeAfterAction(attacker, 'attack');
    this.refreshHover();
    this.updateHud();
    this.syncHighlights();
  }

  async performAbility(unit, target) {
    if (!unit || !target || this.busy || this.battle.phase !== 'player') return;
    const check = this.battle.canUseAbility(unit, target);
    if (!check.ok) {
      this.flashHint(describeReason(check.reason), 'bad');
      this.audio.error();
      return;
    }
    this.busy = true;
    this.hint = null;
    this.hintTone = '';
    this.updateHud();
    this.syncHighlights();
    let result;
    try {
      result = await this.battle.useAbility(unit, target);
    } catch (error) {
      console.error('[black-relay] ability failed', error);
      result = { ok: false, reason: 'INVALID_TARGET' };
    }
    if (!result.ok) {
      this.busy = false;
      this.flashHint(describeReason(result.reason), 'bad');
      this.audio.error();
      this.syncHighlights();
      return;
    }
    if (this.battle.endState) {
      this.busy = false;
      this.syncHighlights();
      return;
    }
    this.busy = false;
    this.mode = this.modeAfterAction(unit, 'ability');
    this.refreshHover();
    this.updateHud();
    this.syncHighlights();
  }

  async performOverwatch() {
    return this.performStatusAction('overwatch');
  }

  async performBrace() {
    return this.performStatusAction('brace');
  }

  async performToggleStance() {
    if (!this.battle || this.busy || this.battle.phase !== 'player') return;
    const unit = this.battle.getUnitById(this.selectedId);
    if (!unit?.alive) {
      this.flashHint('先选择一支人类小队。', 'bad');
      return;
    }
    const check = this.battle.canToggleCrouch(unit);
    if (!check.ok) {
      this.flashHint(describeReason(check.reason), 'bad');
      this.audio.error();
      return;
    }
    this.busy = true;
    this.hint = null;
    this.hintTone = '';
    this.audio.click();
    this.updateHud();
    this.syncHighlights();
    let result;
    try {
      result = await this.battle.toggleCrouch(unit);
    } catch (error) {
      console.error('[black-relay] stance toggle failed', error);
      result = { ok: false, reason: 'INVALID_TARGET' };
    }
    this.busy = false;
    if (!result.ok) {
      this.flashHint(describeReason(result.reason), 'bad');
      this.audio.error();
    }
    this.refreshHover();
    this.updateHud();
    this.syncHighlights();
  }

  roofMoveAt(cell) {
    if (
      !cell ||
      !this.battle ||
      this.mode !== 'move' ||
      this.battle.phase !== 'player' ||
      this.busy
    ) {
      return null;
    }
    const unit = this.battle.getUnitById(this.selectedId);
    if (!unit?.alive || unit.hasMoved || unit.ap < 1) return null;
    return this.battle.roofKindAt(unit, cell.x, cell.y);
  }

  async performRoofMove(kind, target = null) {
    if (!this.battle || this.busy || this.battle.phase !== 'player') return;
    const unit = this.battle.getUnitById(this.selectedId);
    if (!unit?.alive) {
      this.flashHint('先选择一支人类小队。', 'bad');
      return;
    }
    const check = this.battle.roofCheck(unit, kind);
    if (!check.ok) {
      this.flashHint(describeReason(check.reason), 'bad');
      this.audio.error();
      return;
    }
    const destination = target
      ? check.moves.find((cell) => cell.x === target.x && cell.y === target.y)
      : check.moves[0];
    if (!destination) {
      this.flashHint('该格不是有效的屋顶通道。', 'bad');
      this.audio.error();
      return;
    }
    this.busy = true;
    this.hint = null;
    this.hintTone = '';
    this.audio.click();
    this.updateHud();
    this.syncHighlights();
    let result;
    try {
      result =
        kind === 'ascend'
          ? await this.battle.climbRoof(unit, destination)
          : await this.battle.descendRoof(unit, destination);
    } catch (error) {
      console.error('[black-relay] roof move failed', error);
      result = { ok: false, reason: 'INVALID_TARGET' };
    }
    this.busy = false;
    if (!result.ok) {
      this.flashHint(describeReason(result.reason), 'bad');
      this.audio.error();
      this.updateHud();
      this.syncHighlights();
      return;
    }
    this.mode = this.modeAfterAction(unit, 'move');
    this.refreshHover();
    this.updateHud();
    this.syncHighlights();
  }

  async performReload() {
    if (!this.battle || this.busy || this.battle.phase !== 'player') return;
    const unit = this.battle.getUnitById(this.selectedId);
    if (!unit?.alive) {
      this.flashHint('先选择一支人类小队。', 'bad');
      return;
    }
    const check = this.battle.canReload(unit);
    if (!check.ok) {
      this.flashHint(describeReason(check.reason), 'bad');
      this.audio.error();
      return;
    }
    this.busy = true;
    this.audio.click();
    this.updateHud();
    const result = await this.battle.reload(unit);
    this.busy = false;
    if (!result.ok) {
      this.flashHint(describeReason(result.reason), 'bad');
      this.audio.error();
    }
    this.refreshHover();
    this.updateHud();
    this.syncHighlights();
  }

  async performLoadout(kind, value) {
    if (!this.battle || this.busy || this.battle.phase !== 'player') return;
    const unit = this.battle.getUnitById(this.selectedId);
    if (!unit?.alive) return;
    const result =
      kind === 'mode'
        ? await this.battle.setFireMode(unit, value)
        : await this.battle.setAmmoType(unit, value);
    if (!result.ok) {
      this.flashHint(describeReason(result.reason), 'bad');
      this.audio.error();
    } else {
      this.audio.click();
    }
    this.refreshHover();
    this.updateHud();
    this.syncHighlights();
  }

  async cycleFireMode() {
    if (!this.battle || this.busy || this.battle.phase !== 'player') return;
    const unit = this.battle.getUnitById(this.selectedId);
    if (!unit?.alive) {
      this.flashHint('先选择一支人类小队。', 'bad');
      return;
    }
    const weapon = unit.weapon ?? unit.type?.weapon;
    const modes = weapon?.modes ? Object.keys(weapon.modes) : [];
    if (modes.length < 2) {
      this.flashHint('当前武器只有单一射击模式。', 'warn');
      return;
    }
    const current = modes.includes(unit.fireMode)
      ? unit.fireMode
      : weapon.defaultMode ?? modes[0];
    const next = modes[(modes.indexOf(current) + 1) % modes.length];
    await this.performLoadout('mode', next);
  }

  async performCapture(deviceId) {
    if (!this.battle || this.busy || this.battle.phase !== 'player') return;
    const unit = this.battle.getUnitById(this.selectedId);
    const device = this.battle.getDevice?.(deviceId);
    if (!unit?.alive || !device) {
      this.flashHint('先选择一支与节点相邻的小队。', 'bad');
      return;
    }
    const check = this.battle.canCapture(unit, device);
    if (!check.ok) {
      this.flashHint(describeReason(check.reason), 'bad');
      this.audio.error();
      return;
    }
    this.busy = true;
    this.hint = null;
    this.hintTone = '';
    this.updateHud();
    this.syncHighlights();
    const result = await this.battle.captureDevice(unit, device);
    this.busy = false;
    if (!result.ok) {
      this.flashHint(describeReason(result.reason), 'bad');
      this.audio.error();
    } else {
      this.audio.phase();
      this.renderer.effects.add('ring', 760, {
        cell: device,
        color: unit.faction.color,
      });
      this.toast(`${device.code} 已接入 // ${device.name}`, 'good', 2100);
    }
    this.refreshHover();
    this.updateHud();
    this.syncHighlights();
  }

  async performStatusAction(kind) {
    if (!this.battle || this.busy || this.battle.phase !== 'player') return;
    const unit = this.battle.getUnitById(this.selectedId);
    if (!unit?.alive) {
      this.flashHint('先选择一支人类小队。', 'bad');
      return;
    }
    const check =
      kind === 'overwatch' ? this.battle.canOverwatch(unit) : this.battle.canBrace(unit);
    if (!check.ok) {
      this.flashHint(describeReason(check.reason), 'bad');
      this.audio.error();
      return;
    }
    this.busy = true;
    this.hint = null;
    this.hintTone = '';
    this.audio.click();
    this.updateHud();
    this.syncHighlights();
    let result;
    try {
      result =
        kind === 'overwatch'
          ? await this.battle.setOverwatch(unit)
          : await this.battle.brace(unit);
    } catch (error) {
      console.error(`[black-relay] ${kind} failed`, error);
      result = { ok: false, reason: 'INVALID_TARGET' };
    }
    this.busy = false;
    if (!result.ok) {
      this.flashHint(describeReason(result.reason), 'bad');
      this.audio.error();
      this.updateHud();
      this.syncHighlights();
      return;
    }
    this.mode = 'move';
    this.refreshHover();
    this.updateHud();
    this.syncHighlights();
  }

  async endTurn() {
    if (!this.battle || this.busy) return;
    if (this.battle.phase !== 'player') {
      this.toast(
        this.battle.phase === 'enemy' ? '敌军正在行动。' : '当前无法结束回合。',
        'warn',
      );
      return;
    }
    this.busy = true;
    this.selectedId = null;
    this.inspectId = null;
    this.lastUnitClick = null;
    this.hint = null;
    this.hintTone = '';
    this.audio.endTurn();
    this.updateHud();
    this.syncHighlights();
    let result;
    try {
      result = await this.battle.endPlayerRound();
    } catch (error) {
      console.error('[black-relay] end turn failed', error);
      result = { ok: false, reason: 'INVALID_TARGET' };
    }
    if (!result?.ok) {
      this.busy = false;
      this.toast('回合交接失败。', 'bad');
      this.updateHud();
      return;
    }
    if (this.battle.endState) {
      this.busy = false;
      this.syncHighlights();
      return;
    }
    this.busy = false;
    const next = this.battle.getPlayerUnits().find((unit) => unit.alive);
    this.selectedId = next?.id ?? null;
    this.mode = next ? 'move' : 'move';
    this.refreshHover();
    this.updateHud();
    this.syncHighlights();
  }

  async beginBattle() {
    if (!this.battle || this.launching || this.battle.phase !== 'setup') return;
    if (!this.storyPlayed && this.level.dialogue?.length) {
      this.storyPlayed = true;
      this.hud.showStory(this.level.dialogue, () => {
        void this._startBattle();
      });
      return;
    }
    await this._startBattle();
  }

  async _startBattle() {
    if (!this.battle || this.launching || this.battle.phase !== 'setup') return;
    this.launching = true;
    this.busy = true;
    this.resultShown = false;
    this.storyPlayed = true;
    this.hud.hideIntro();
    this.hud.hideResult();
    this.hud.hideHelp();
    this.audio.unlock();
    this.audio.start();
    this.updateHud();
    this.syncHighlights();
    let failure = null;
    try {
      await this.battle.start();
    } catch (error) {
      failure = error;
      console.error('[black-relay] battle start failed', error);
    }
    this.launching = false;
    if (failure) {
      this.busy = false;
      this.toast('战术链路建立失败，请重新部署。', 'bad');
      this.updateHud();
      return;
    }
    if (this.battle.endState) {
      this.busy = false;
      this.syncHighlights();
      return;
    }
    this.busy = false;
    const first = this.battle.getPlayerUnits().find((unit) => unit.alive);
    this.selectedId = first?.id ?? null;
    this.inspectId = null;
    this.lastUnitClick = null;
    this.mode = 'move';
    this.refreshHover();
    this.updateHud();
    this.syncHighlights();
    this.toast('战术链路已建立 // 选择单位下达指令', '', 2800);
  }

  restartBattle() {
    if (this.launching || this.busy) {
      this.toast('链路忙，暂时无法重新部署。', 'warn');
      return;
    }
    const wasResult = this.hud.isResultOpen();
    window.clearTimeout(this.saveTimer);
    this.saveRepository.clear();
    this.savedEnvelope = null;
    this.hud.setContinueAvailable(false);
    this.battle = this.createBattle();
    this.battle.setOnStateChange(() => this.scheduleSave());
    this.selectedId = null;
    this.inspectId = null;
    this.lastUnitClick = null;
    this.mode = 'move';
    this.busy = false;
    this.hint = null;
    this.hintTone = '';
    this.resultShown = false;
    this.hover = { cell: null, unit: null, preview: null };
    this.hoverSignature = '';
    this.hoverPoint = null;
    this.reachableMap = null;
    this.renderer.setBattle(this.battle);
    this.renderer.clearHighlights();
    this.renderer.resetView();
    this.hud.setBattle(this.battle);
    this.hud.hideHelp();
    this.hud.hideResult();
    this.hud.hideIntro();
    this.audio.click();
    if (wasResult) this.hud.showToast('重新部署 // COLD VEIL', '', 1800);
    void this.beginBattle();
  }

  state() {
    return {
      selectedId: this.selectedId,
      inspectUnit: this.inspectId
        ? this.battle?.getUnitById(this.inspectId) ?? null
        : null,
      mode: this.mode,
      busy: this.busy,
      hint: this.hint,
      hintTone: this.hintTone,
      hoverUnit: this.hover.unit,
      preview: this.hover.preview,
    };
  }

  updateHud() {
    if (!this.battle) return;
    this.hud.update(this.battle, this.state());
    this.scheduleSave();
  }

  syncHighlights() {
    if (!this.battle) return;
    const selected = this.battle.getUnitById(this.selectedId);
    const live = selected?.alive ? selected : null;
    const patch = {
      selectedCell: live ? { x: live.x, y: live.y } : null,
      selectedUnit: live,
      inspectedUnit: this.inspectId
        ? this.battle.getUnitById(this.inspectId) ?? null
        : null,
      hoverCell: this.hover.cell,
      hoverUnit: this.hover.unit,
      move: [],
      climb: [],
      descend: [],
      attack: [],
      ability: [],
      path: [],
      attackPreview: null,
    };
    this.reachableMap = null;

    if (live && this.battle.phase === 'player' && !this.busy) {
      if (this.mode === 'move' && !live.hasMoved && live.ap > 0) {
        const nodes = this.battle.reachable(live);
        this.reachableMap = nodes;
        patch.move = [...nodes.values()]
          .filter((node) => node.cost > 0)
          .map((node) => ({ x: node.x, y: node.y }));
        const roofMoves = this.battle.roofMovesFor(live);
        patch.climb = roofMoves.ascend;
        patch.descend = roofMoves.descend;
        if (this.hover.cell) {
          const node = nodes.get(keyOf(this.hover.cell.x, this.hover.cell.y));
          if (node && node.cost > 0) {
            const path = pathFrom(nodes, node.x, node.y);
            if (path) patch.path = path;
          }
        }
      }

      if (this.mode === 'attack' && !live.hasAttacked && live.ap > 0) {
        patch.attack = cellsInRange(
          live,
          this.battle.rangeFor(live),
          this.level.map.width,
          this.level.map.height,
        ).filter((cell) => hasLineOfSight(this.level, live, cell));
        if (this.battle.isEnemyUnit(this.hover.unit) && this.hover.unit.alive) {
          const preview = this.makePreview(live, this.hover.unit);
          patch.attackPreview = {
            attacker: live,
            target: this.hover.unit,
            valid: preview.valid,
            label: preview.valid
              ? `${preview.profile.chance}% · ${preview.profile.damage}`
              : preview.message,
          };
        }
      }

      if (
        this.mode === 'ability' &&
        live.ability &&
        live.cooldown <= 0 &&
        live.ap > 0
      ) {
        const targets = this.battle.abilityTargets(live);
        if (targets?.kind === 'tile') patch.ability = targets.cells;
        else if (targets?.kind) {
          patch.ability = targets.units.map((unit) => ({ x: unit.x, y: unit.y }));
        }
      }
    }
    this.renderer.setHighlights(patch);
  }

  flashHint(text, tone = 'warn', duration = 4200) {
    window.clearTimeout(this.hintTimer);
    this.hint = text;
    this.hintTone = tone;
    this.updateHud();
    this.hintTimer = window.setTimeout(() => {
      if (this.hint !== text) return;
      this.hint = null;
      this.hintTone = '';
      this.updateHud();
    }, duration);
  }

  toast(text, tone = '', duration = 2400) {
    this.hud.showToast(text, tone, duration);
  }

  toggleSound() {
    const muted = !this.audio.muted;
    this.audio.setMuted(muted);
    this.hud.setSoundMuted(muted);
    if (!muted) {
      this.audio.unlock();
      this.audio.click();
    }
    this.toast(muted ? '音频链路静默' : '音频链路恢复', '', 1400);
  }

  onKeyDown(event) {
    const key = event.key.toLowerCase();
    const target = event.target;
    const isForm =
      target instanceof HTMLElement &&
      target.closest('button, a, input, textarea, select, [contenteditable]');

    if (key === 'escape') {
      if (this.hud.isUnitPopoverOpen()) {
        this.hud.hideUnitPopover();
        event.preventDefault();
        return;
      }
      if (this.hud.isHelpOpen()) {
        this.hud.hideHelp();
        this.updateHud();
        event.preventDefault();
        return;
      }
      if (this.hud.isResultOpen()) {
        this.hud.hideResult();
        event.preventDefault();
        return;
      }
    }

    if (this.hud.isHelpOpen()) {
      if (key === 'h' || key === '?') {
        this.hud.hideHelp();
        event.preventDefault();
      }
      return;
    }

    if (this.hud.isStoryOpen()) {
      if (isForm && key !== 'escape') return;
      if (key === 'enter' || key === ' ') {
        this.hud.advanceStory();
        event.preventDefault();
      } else if (key === 'escape') {
        this.hud.skipStory();
        event.preventDefault();
      }
      return;
    }

    if (this.hud.isResultOpen()) {
      if (key === 'r') {
        this.restartBattle();
        event.preventDefault();
      }
      if (key === 'enter' && target === document.body) {
        this.restartBattle();
        event.preventDefault();
      }
      return;
    }

    if (this.hud.isIntroOpen()) {
      if ((key === 'enter' || key === ' ') && !isForm) {
        void this.beginBattle();
        event.preventDefault();
      } else if (key === 'h' || key === '?') {
        this.hud.showHelp();
        event.preventDefault();
      }
      return;
    }

    if (key === 'escape' && this.battle?.phase !== 'ended') {
      this.lastUnitClick = null;
      if (this.inspectId) {
        this.inspectId = null;
        this.refreshHover();
        this.updateHud();
        this.syncHighlights();
      } else if (this.mode !== 'move') {
        this.setMode('move');
      } else if (this.selectedId) {
        this.selectedId = null;
        this.hint = null;
        this.hintTone = '';
        this.updateHud();
        this.syncHighlights();
      }
      event.preventDefault();
      return;
    }

    if (isForm) {
      const textEntry =
        target instanceof HTMLElement &&
        target.closest('input, textarea, select, [contenteditable]');
      if (!textEntry && (key === 'q' || key === 'e')) {
        this.rotateView(key === 'q' ? -1 : 1);
        event.preventDefault();
      } else if (!textEntry && key === 'c') {
        void this.performToggleStance();
        event.preventDefault();
      } else if (!textEntry && key === 'x') {
        void this.cycleFireMode();
        event.preventDefault();
      }
      return;
    }

    if (key === 'h' || key === '?') {
      this.hud.showHelp();
      event.preventDefault();
      return;
    }

    if (this.battle?.phase === 'ended') {
      if (key === 'r') {
        this.restartBattle();
        event.preventDefault();
      }
      return;
    }

    if (key === ' ') {
      void this.endTurn();
      event.preventDefault();
      return;
    }

    if (key === 'q' || key === 'e') {
      this.rotateView(key === 'q' ? -1 : 1);
      event.preventDefault();
      return;
    }

    if (key === 'c') {
      void this.performToggleStance();
      event.preventDefault();
      return;
    }

    if (key === 'x') {
      void this.cycleFireMode();
      event.preventDefault();
      return;
    }

    if (key === 'r') {
      void this.performReload();
      event.preventDefault();
      return;
    }

    if (key === 'm') {
      this.setMode('move');
      event.preventDefault();
      return;
    }
    if (key === 'f') {
      this.setMode('attack');
      event.preventDefault();
      return;
    }
    if (key === 'a') {
      this.setMode('ability');
      event.preventDefault();
      return;
    }
    if (key === '+' || key === '=') {
      this.setView('in');
      event.preventDefault();
      return;
    }
    if (key === '-' || key === '_') {
      this.setView('out');
      event.preventDefault();
      return;
    }
    if (key >= '1' && key <= '4') {
      const players = this.battle?.getPlayerUnits().filter((unit) => unit.alive) ?? [];
      const unit = players[Number(key) - 1];
      if (unit) this.selectUnit(unit.id);
      event.preventDefault();
    }
  }

  async handleEvent(event) {
    if (!event) return;
    switch (event.type) {
      case 'log':
        this.hud.appendLog(event.entry);
        return;
      case 'round':
        this.hud.update(this.battle, this.state());
        this.hud.showBanner(
          `TURN ${String(event.round).padStart(2, '0')}`,
          `ROUND ${String(event.round).padStart(2, '0')} · ${this.level.codeName}`,
        );
        this.audio.round(event.round);
        return;
      case 'phase':
        this.hud.update(this.battle, this.state());
        if (event.phase === 'enemy') {
          this.hud.showBanner(
            'HOSTILE ACTIVITY',
            `${this.level.enemyShort ?? '敌军'}行动`,
            'enemy',
          );
          this.audio.alert();
          this.toast(
            `敌军回合：${this.level.enemyShort ?? '敌军'}开始活动`,
            'warn',
            1800,
          );
        } else if (event.phase === 'player' && event.round > 1) {
          this.audio.radio();
        }
        return;
      case 'move':
        this.audio.move();
        this.updateHud();
        this.syncHighlights();
        await this.renderer.animateMove(event.unit, event.from, event.path ?? [], 370);
        this.updateHud();
        this.syncHighlights();
        return;
      case 'roof': {
        const destination = event.path?.[0] ?? event.unit;
        this.audio.move();
        this.updateHud();
        this.syncHighlights();
        this.renderer.effects.add('ring', 720, {
          cell: destination,
          color: event.kind === 'ascend' ? '#ffd27d' : '#7de9ff',
        });
        if (event.kind === 'ascend') {
          this.hud.showToast(
            `登上楼顶 ${event.roof.code} // 射程 +${RULES.rooftopRangeBonus} · 屋顶掩体 +${RULES.rooftopCoverBonus}`,
            'good',
            2400,
          );
        }
        await this.renderer.animateMove(event.unit, event.from, event.path ?? [], 460);
        this.updateHud();
        this.syncHighlights();
        return;
      }
      case 'attack':
        await this.visualizeAttack(event);
        return;
      case 'reload':
        this.updateHud();
        this.audio.click();
        return;
      case 'loadout':
        this.updateHud();
        return;
      case 'device':
        this.updateHud();
        this.syncHighlights();
        return;
      case 'morale':
        this.updateHud();
        return;
      case 'status':
        this.renderer.effects.add('ring', 620, {
          cell: event.unit,
          color:
            event.kind === 'overwatch'
              ? '#7de9ff'
              : event.kind === 'stance'
                ? event.stance === 'crouched'
                  ? '#ffd27d'
                  : '#9bffc9'
                : '#9bffc9',
        });
        this.updateHud();
        this.syncHighlights();
        await sleep(240);
        return;
      case 'overwatch':
        this.audio.alert();
        this.hud.showToast(
          `警戒射击 // ${event.unit.tag} → ${event.target.tag}`,
          'warn',
          1800,
        );
        this.updateHud();
        this.syncHighlights();
        await sleep(180);
        return;
      case 'ability':
        await this.visualizeAbility(event);
        return;
      case 'spawn':
        this.hud.showToast(
          `${this.level.enemyShort ?? '敌军'}增援 // ${event.units.length} 个新信号`,
          'warn',
          2200,
        );
        this.audio.spawn();
        this.renderer.effects.add('spawn', 700, {
          cells: event.units.map((unit) => ({ x: unit.x, y: unit.y })),
          color: '#ff6f66',
        });
        this.updateHud();
        this.syncHighlights();
        await sleep(720);
        return;
      case 'death':
        await this.visualizeDeath(event);
        return;
      case 'end':
        await this.finishBattle(event);
        return;
      default:
        return;
    }
  }

  async visualizeAttack(event) {
    const { attacker, target } = event;
    const color =
      attacker.side === 'player'
        ? attacker.faction?.color ?? '#9bffc9'
        : '#ff6f66';
    const targetColor =
      target.side === 'player' ? target.faction?.color ?? '#9bffc9' : '#ff6f66';
    const fx = resolveWeaponFx(event.profile);
    const shots = tracerLayout(fx);
    const flight =
      fx.category === 'marksman'
        ? 190
        : fx.category === 'autocannon'
          ? 210
          : fx.category === 'shotgun'
            ? 120
            : fx.category === 'lmg'
              ? 170
              : 150;
    const impactDelay = Math.max(55, flight - 20);
    this.audio.weapon(attacker.side, {
      hit: event.hit,
      crit: event.crit,
      killed: event.killed,
    });
    for (let index = 0; index < fx.muzzleCount; index += 1) {
      this.renderer.effects.add('muzzle', 170, {
        cell: attacker,
        to: target,
        color,
        scale: fx.heavy ? 1.7 : 1,
        delay: index * fx.muzzleStagger,
      });
    }
    for (const shot of shots) {
      this.renderer.effects.add('tracer', flight, {
        from: attacker,
        to: target,
        color,
        width: shot.width,
        smoke: fx.smoke,
        fromJitter: shot.fromJitter,
        toJitter: shot.toJitter,
        seed: shot.index,
        delay: shot.delay,
      });
    }
    const groundOffset = { x: 0, y: 8 };
    if (event.hit) {
      this.renderer.effects.add('impact', 680, {
        cell: target,
        color: event.crit ? '#ffd27d' : targetColor,
        delay: impactDelay,
        scale: fx.impactScale,
        seed: shots[0]?.index ?? 0,
      });
      this.renderer.effects.add('dust', fx.dustLife, {
        cell: target,
        scale: fx.dustScale,
        count: fx.dustCount,
        heavy: fx.heavy,
        color: fx.dustColor,
        offset: groundOffset,
        delay: impactDelay + 10,
      });
      if (fx.residue > 0) {
        this.renderer.effects.add('smoke', fx.residueLife, {
          cell: target,
          scale: fx.dustScale,
          count: 4 + Math.round(fx.residue * 5),
          color: '#9aa094',
          offset: groundOffset,
          delay: impactDelay + 55,
        });
      }
      const damageText =
        event.shieldAbsorbed > 0 && event.damage === 0
          ? `SHIELD -${event.shieldAbsorbed}`
          : `-${event.damage}`;
      this.renderer.effects.add('float', 980, {
        cell: target,
        text: damageText,
        color:
          event.shieldAbsorbed > 0 && event.damage === 0
            ? '#7de9ff'
            : event.crit
              ? '#ffd27d'
              : '#ff8d84',
        big: event.crit || event.killed,
        delay: impactDelay + 5,
      });
      if (event.shieldAbsorbed > 0 && event.damage > 0) {
        this.renderer.effects.add('float', 780, {
          cell: target,
          text: `SH -${event.shieldAbsorbed}`,
          color: '#7de9ff',
          delay: impactDelay + 160,
        });
      }
      this.renderer.addShake(
        fx.shake + (event.crit ? 2 : 0) + (event.killed ? 2 : 0),
        fx.shakeDuration + (event.killed ? 140 : event.crit ? 90 : 0),
      );
    } else {
      const miss = shots[0] ?? { toJitter: { x: 0, y: 0 } };
      this.renderer.effects.add('dust', Math.round(fx.dustLife * 0.85), {
        cell: target,
        scale: Math.max(0.5, fx.dustScale * 0.7),
        count: Math.max(5, Math.round(fx.dustCount * 0.55)),
        heavy: false,
        color: '#a3a596',
        offset: {
          x: (miss.toJitter?.x ?? 0) + 8,
          y: 9 + (miss.toJitter?.y ?? 0) * 0.5,
        },
        delay: impactDelay + 10,
      });
      this.renderer.effects.add('float', 900, {
        cell: target,
        text: 'MISS',
        color: '#8ca39b',
        delay: impactDelay + 10,
      });
      this.renderer.addShake(
        Math.max(2, Math.round(fx.shake * 0.5)),
        Math.round(fx.shakeDuration * 0.7),
      );
    }
    this.updateHud();
    await sleep(event.hit ? 500 : 360);
    this.updateHud();
    this.syncHighlights();
  }

  async visualizeAbility(event) {
    if (event.kind === 'mark') {
      this.audio.mark();
      this.renderer.effects.add('mark', 760, {
        cell: event.target,
        color: '#ffd27d',
      });
      this.renderer.effects.add('float', 900, {
        cell: event.target,
        text: 'MARKED',
        color: '#ffd27d',
        delay: 70,
      });
      this.updateHud();
      await sleep(520);
      return;
    }
    if (event.kind === 'aegis') {
      this.audio.aegis();
      this.renderer.effects.add('aegis', 900, {
        cell: event.target,
        color: '#7de9ff',
      });
      this.renderer.effects.add('float', 900, {
        cell: event.target,
        text: `+${event.points} SHIELD`,
        color: '#7de9ff',
        delay: 80,
      });
      this.updateHud();
      await sleep(520);
      return;
    }
    if (event.kind === 'phase') {
      this.audio.phase();
      this.renderer.effects.add('teleport', 650, {
        from: event.from,
        to: event.to,
        color: event.unit.faction?.color ?? '#7de9ff',
      });
      await this.renderer.animateMove(
        event.unit,
        event.from,
        [{ x: event.to.x, y: event.to.y }],
        300,
      );
      this.updateHud();
      this.syncHighlights();
      await sleep(300);
      return;
    }
    this.updateHud();
  }

  async visualizeDeath(event) {
    const unit = event.unit;
    this.audio.death();
    this.renderer.effects.add('shards', 900, {
      cell: unit,
      color:
        unit.side === 'player'
          ? unit.faction?.color ?? '#9bffc9'
          : '#ff6f66',
    });
    this.renderer.addShake(6, 260);
    this.updateHud();
    this.syncHighlights();
    await sleep(480);
  }

  async finishBattle(event) {
    if (this.resultShown) return;
    this.resultShown = true;
    this.busy = false;
    this.selectedId = null;
    this.hint = null;
    this.hintTone = '';
    this.hud.hideHelp();
    this.updateHud();
    this.syncHighlights();
    this.audio.end(event.outcome);
    await sleep(780);
    this.hud.showResult(event.endState ?? this.battle.endState);
  }
}

export function boot() {
  try {
    new BlackRelayApp();
  } catch (error) {
    console.error('[black-relay] boot failed', error);
    const bootStatus = document.getElementById('boot-status');
    if (bootStatus) {
      bootStatus.textContent = `BOOT FAILURE // ${error.message}`;
      bootStatus.hidden = false;
      return;
    }
    const report = document.createElement('pre');
    report.className = 'boot-error';
    report.textContent = `BOOT FAILURE // ${error.stack ?? error.message}`;
    document.body.append(report);
  }
}
