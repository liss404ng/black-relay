/**
 * DOM command deck: briefing, roster, live telemetry, combat log and overlays.
 * The HUD never mutates battle state; it only mirrors it.
 */

import { portraitForType, portraitMarkup } from '../content/portraits.js';
import {
  hydrateIcons,
  icon,
  roleForUnit,
  roleIcon,
  roleMeta,
} from '../content/icons.js';
import { weaponIconFor } from '../content/weapons.js';
import { RULES, isCrouched } from '../core/rules.js';

const esc = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const pad = (value) => String(value).padStart(2, '0');
const percent = (value, max) =>
  max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;

const PHASE_LABEL = {
  setup: '链路待机',
  player: '协约行动',
  enemy: '敌军行动',
  ended: '行动结束',
};

const PHASE_CODE = {
  setup: 'S',
  player: 'P',
  enemy: 'E',
  ended: 'X',
};

const FACTION_ICON = {
  concord: 'concord',
  brood: 'brood',
  korr: 'target',
  vael: 'target',
};

const unitLabel = (unit) => unit?.squad?.name ?? unit?.name ?? '未知单位';

const squadLine = (unit) =>
  unit?.squad
    ? `${unit.squad.designation} · ${unit.squad.pax} PAX · 队长 ${unit.name}`
    : `${unit?.faction?.species ?? ''} · ${unit?.role ?? ''}`;

const billetLabel = (unit) => {
  const meta = roleMeta(roleForUnit(unit));
  return `${meta.name} / ${meta.cn}`;
};

export class Hud {
  constructor(level, callbacks = {}) {
    this.level = level;
    this.callbacks = callbacks;
    this.battle = null;
    this.selectedId = null;
    this.mode = 'move';
    this.busy = false;
    this.logCount = 0;
    this.toastTimer = null;
    this.bannerTimer = null;
    this.clockTimer = null;
    this.popoverUnitId = null;
    this.popoverAnchor = null;
    this.lastRosterClick = null;
    this.story = null;

    this._cacheDom();
    this._bindEvents();
    this._populateStatic();
    this._tickClock();
    this.clockTimer = window.setInterval(() => this._tickClock(), 1000);
  }

  _cacheDom() {
    const el = (id) => document.getElementById(id);
    this.dom = {
      metaOp: el('meta-op'),
      metaSector: el('meta-sector'),
      metaClass: el('meta-class'),
      linkStatus: el('link-status'),
      hudClock: el('hud-clock'),
      stripObjective: el('strip-objective'),
      stripObjectiveCode: el('strip-objective-code'),
      stripRound: el('strip-round'),
      stripHostiles: el('strip-hostiles'),
      stripThreat: el('strip-threat'),
      stripUplink: el('strip-uplink'),
      phaseBlock: el('phase-block'),
      phaseLed: el('phase-led'),
      stripPhase: el('strip-phase'),
      briefCode: el('brief-code'),
      briefTitle: el('brief-title'),
      briefEn: el('brief-en'),
      briefCopy: el('brief-copy'),
      briefWindow: el('brief-window'),
      briefThreat: el('brief-threat'),
      briefLaunch: el('brief-launch'),
      briefLaunchTitle: el('brief-launch-title'),
      briefLaunchCode: el('brief-launch-code'),
      briefOverlay: el('brief-overlay'),
      btnCloseBrief: el('btn-close-brief'),
      objectivesList: el('objectives-list'),
      roster: el('roster'),
      teamAvatarStrip: el('team-avatar-strip'),
      threatCard: el('threat-card'),
      factionStrip: el('faction-strip'),
      engagementRail: el('engagement-rail'),
      selectionBlock: el('selection-block'),
      selectionKicker: el('selection-kicker'),
      selectionCn: el('selection-cn'),
      selectionDetail: el('selection-detail'),
      statGrid: el('stat-grid'),
      targetFeed: el('target-feed'),
      unitPopover: el('unit-popover'),
      deviceList: el('device-list'),
      cityRailCount: el('city-rail-count'),
      logLines: el('log-lines'),
      logRound: el('log-round'),
      orderHint: el('order-hint'),
      ordersSelected: el('orders-selected'),
      btnEndTurn: el('btn-end-turn'),
      turnBanner: el('turn-banner'),
      mapHint: el('map-hint'),
      toast: el('toast'),
      introOverlay: el('intro-overlay'),
      introOp: el('intro-op'),
      introCopy: el('intro-copy'),
      introObjective: el('intro-objective'),
      introObjectiveSub: el('intro-objective-sub'),
      introFactions: el('intro-factions'),
      btnStart: el('btn-start'),
      btnContinue: el('btn-continue'),
      btnIntroHelp: el('btn-intro-help'),
      resultOverlay: el('result-overlay'),
      resultPanel: el('result-panel'),
      resultTitle: el('result-title'),
      resultEnglish: el('result-english'),
      resultReason: el('result-reason'),
      resultGrid: el('result-grid'),
      resultObjectives: el('result-objectives'),
      resultOp: el('result-op'),
      resultClassification: el('result-classification'),
      btnRedeploy: el('btn-redeploy'),
      btnCloseResult: el('btn-close-result'),
      helpOverlay: el('help-overlay'),
      btnHelp: el('btn-help'),
      btnSound: el('btn-sound'),
      btnRestart: el('btn-restart'),
      btnCloseHelp: el('btn-close-help'),
      btnHelpDone: el('btn-help-done'),
      storyOverlay: el('story-overlay'),
      storyOp: el('story-op'),
      storyPortrait: el('story-portrait'),
      storySide: el('story-side'),
      storySpeaker: el('story-speaker'),
      storyRole: el('story-role'),
      storyText: el('story-text'),
      storyCode: el('story-code'),
      storyProgress: el('story-progress'),
      storyNext: el('story-next'),
      storySkip: el('story-skip'),
      statusSeed: el('status-seed'),
      modeButtons: [...document.querySelectorAll('[data-mode]')],
      viewButtons: [...document.querySelectorAll('[data-view]')],
    };
  }

  _bindEvents() {
    const cb = this.callbacks;
    this.dom.btnStart.addEventListener('click', () => cb.onStart?.());
    this.dom.btnContinue?.addEventListener('click', () => cb.onContinue?.());
    this.dom.btnIntroHelp.addEventListener('click', () => this.showHelp());
    this.dom.btnHelp.addEventListener('click', () => this.toggleHelp());
    this.dom.btnCloseHelp.addEventListener('click', () => this.hideHelp());
    this.dom.btnHelpDone.addEventListener('click', () => this.hideHelp());
    this.dom.helpOverlay.addEventListener('click', (event) => {
      if (event.target === this.dom.helpOverlay) this.hideHelp();
    });
    this.dom.storyNext.addEventListener('click', () => this.advanceStory());
    this.dom.storySkip.addEventListener('click', () => this.skipStory());

    this.dom.briefLaunch?.addEventListener('click', () => this.showBriefing());
    this.dom.btnCloseBrief?.addEventListener('click', () => this.hideBriefing());
    this.dom.briefOverlay?.addEventListener('click', (event) => {
      if (event.target === this.dom.briefOverlay) this.hideBriefing();
    });
    window.addEventListener(
      'keydown',
      (event) => {
        if (!this.isBriefingOpen()) return;
        if (event.key === 'Escape') {
          this.hideBriefing();
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        if (event.key !== 'Tab') {
          event.stopPropagation();
        }
      },
      true,
    );

    this.dom.btnSound.addEventListener('click', () => cb.onSoundToggle?.());
    this.dom.btnRestart.addEventListener('click', () => cb.onRestart?.());

    // Roster cards and team avatars are re-rendered after every selection, so a
    // native `dblclick` would target the container instead of the new card.
    // Detect the second click ourselves from the stable unit id instead.
    const handleRosterClick = (event, selector) => {
      const target = event.target.closest(selector);
      if (!target || target.disabled) return;
      const unitId = target.dataset.unitId;
      const now = window.performance.now();
      const last = this.lastRosterClick;
      const isDouble = Boolean(
        last && last.unitId === unitId && now - last.time <= 360,
      );
      this.lastRosterClick = isDouble ? null : { unitId, time: now };
      this.callbacks.onSelectUnit?.(unitId);
      if (!isDouble) return;
      const rect = target.getBoundingClientRect();
      this.callbacks.onShowPopover?.(unitId, {
        x: rect.right,
        y: rect.top + rect.height / 2,
      });
    };
    this.dom.roster.addEventListener('click', (event) =>
      handleRosterClick(event, '.roster-card'),
    );
    this.dom.teamAvatarStrip.addEventListener('click', (event) =>
      handleRosterClick(event, '.team-avatar'),
    );

    this.dom.selectionDetail.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action]');
      if (!button) return;
      if (button.dataset.action === 'ability') this.callbacks.onMode?.('ability');
      if (button.dataset.action === 'overwatch') this.callbacks.onOverwatch?.();
      if (button.dataset.action === 'brace') this.callbacks.onBrace?.();
      if (button.dataset.action === 'stance') this.callbacks.onStance?.();
      if (button.dataset.action === 'cycle-mode') this.callbacks.onCycleMode?.();
      if (button.dataset.action === 'ascend') this.callbacks.onAscend?.();
      if (button.dataset.action === 'descend') this.callbacks.onDescend?.();
      if (button.dataset.action === 'reload') this.callbacks.onReload?.();
      if (button.dataset.action === 'fire-mode') {
        this.callbacks.onLoadout?.('mode', button.dataset.mode);
      }
      if (button.dataset.action === 'ammo-type') {
        this.callbacks.onLoadout?.('ammo', button.dataset.ammo);
      }
      if (button.dataset.action === 'scan') {
        this.callbacks.onInspect?.(button.dataset.unitId);
      }
      if (button.dataset.action === 'capture') {
        this.callbacks.onCapture?.(button.dataset.deviceId);
      }
    });

    this.dom.targetFeed.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action="scan"]');
      if (button) this.callbacks.onInspect?.(button.dataset.unitId);
    });

    this.dom.deviceList?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action="capture"]');
      if (!button || button.disabled) return;
      this.callbacks.onCapture?.(button.dataset.deviceId);
    });

    this.dom.engagementRail.addEventListener('click', (event) => {
      const button = event.target.closest('[data-command]');
      if (!button || button.disabled) return;
      const command = button.dataset.command;
      if (command === 'reload') this.callbacks.onReload?.();
      if (command === 'overwatch') this.callbacks.onOverwatch?.();
      if (command === 'brace') this.callbacks.onBrace?.();
      if (command === 'ascend') this.callbacks.onAscend?.();
      if (command === 'descend') this.callbacks.onDescend?.();
    });

    this.dom.unitPopover.addEventListener('click', (event) => {
      if (event.target.closest('[data-popover-close]')) this.hideUnitPopover();
    });

    for (const button of this.dom.modeButtons) {
      button.addEventListener('click', () => {
        if (!button.disabled) this.callbacks.onMode?.(button.dataset.mode);
      });
    }

    for (const button of this.dom.viewButtons) {
      button.addEventListener('click', () => {
        this.callbacks.onView?.(button.dataset.view);
      });
    }

    this.dom.btnEndTurn.addEventListener('click', () => {
      if (!this.dom.btnEndTurn.disabled) this.callbacks.onEndTurn?.();
    });

    this.dom.btnRedeploy.addEventListener('click', () => {
      this.callbacks.onRestart?.();
    });
    this.dom.btnCloseResult.addEventListener('click', () => this.hideResult());
    this.dom.resultOverlay.addEventListener('click', (event) => {
      if (event.target === this.dom.resultOverlay) this.hideResult();
    });
    window.addEventListener('resize', () => this._positionUnitPopover());
  }

  _populateStatic() {
    hydrateIcons(document);
    const level = this.level;
    document.title = `${level.englishName} // ${level.name} — 战术指挥终端`;

    this.dom.metaOp.textContent = level.opCode;
    this.dom.metaSector.textContent = level.sector;
    this.dom.metaClass.textContent = level.stamp ?? 'TOP SECRET';
    this.dom.stripObjective.textContent = level.objectives.primary.title;
    this.dom.stripObjectiveCode.textContent = `${level.objectives.primary.code} // ALPHA`;
    this.dom.briefCode.textContent = `${level.opCode} // ${level.codeName}`;
    this.dom.briefTitle.textContent = level.name;
    this.dom.briefEn.textContent = `${level.englishName} · ${level.sector}`;
    this.dom.briefCopy.innerHTML = level.briefing
      .map((paragraph) => `<p>${esc(paragraph)}</p>`)
      .join('');
    this.dom.briefWindow.textContent = 'OPEN CLOCK';
    this.dom.briefThreat.textContent = level.enemyName ?? 'HOSTILE FORCE';
    if (this.dom.briefLaunchTitle) this.dom.briefLaunchTitle.textContent = level.name;
    if (this.dom.briefLaunchCode) {
      this.dom.briefLaunchCode.textContent = `${level.opCode} // ${level.codeName}`;
    }
    this.dom.storyOp.textContent = `${level.opCode} // ${level.codeName}`;
    this.dom.statusSeed.textContent = `SEED ----`;

    this._renderObjectives();
    this._renderThreat();
    this._renderFactions();
    this._renderIntro();
    this._renderStats(null);
    this._renderDevices(null);
    this._renderSelection(null, null, {});
    this._renderEngagementRail(null, null, {});
    this._renderTargetFeed(null);
    this._renderOrders(null);
    this._renderRoster(null, null);
    this.dom.stripRound.textContent = '--';
    this.dom.stripHostiles.textContent = '--';
    this.dom.stripThreat.textContent = 'STANDBY';
    this.dom.stripUplink.textContent = 'SYNC';
    this.dom.stripPhase.textContent = '链路待机';
    this.dom.logRound.textContent = 'R00';
    this.dom.orderHint.textContent = '战术链路待机。初始化后选择一支人类小队。';
  }

  _renderObjectives() {
    const objectives = [
      { key: 'primary', item: this.level.objectives.primary },
      { key: 'secondary', item: this.level.objectives.secondary },
      { key: 'constraint', item: this.level.objectives.constraint },
    ];
    this.dom.objectivesList.innerHTML = objectives
      .map(({ key, item }) => {
        const code = key === 'constraint' ? item.code : `${item.code} // ${key === 'primary' ? 'A' : 'B'}`;
        return `
          <li class="objective-item ${key}" data-objective="${key}">
            <div class="objective-topline">
              <span>${esc(code)}</span>
              <span class="objective-status" data-objective-status="${key}">ACTIVE</span>
            </div>
            <strong>${esc(item.title)}</strong>
            <p>${esc(item.detail)}</p>
          </li>`;
      })
      .join('');
    this.dom.objectiveItems = {
      primary: this.dom.objectivesList.querySelector('[data-objective="primary"]'),
      secondary: this.dom.objectivesList.querySelector('[data-objective="secondary"]'),
      constraint: this.dom.objectivesList.querySelector('[data-objective="constraint"]'),
    };
    this.dom.objectiveStatus = {
      primary: this.dom.objectivesList.querySelector('[data-objective-status="primary"]'),
      secondary: this.dom.objectivesList.querySelector('[data-objective-status="secondary"]'),
      constraint: this.dom.objectivesList.querySelector('[data-objective-status="constraint"]'),
    };
  }

  _renderThreat() {
    const counts = new Map();
    for (const hostile of this.level.hostiles) {
      if (hostile.type === 'beacon') continue;
      counts.set(hostile.type, (counts.get(hostile.type) ?? 0) + 1);
    }
    const tags = [...counts.entries()]
      .map(([typeId, count]) => {
        const type = this.level.unitTypes[typeId];
        return `<span class="threat-tag"><b>×${count}</b>${esc(type.name)}</span>`;
      })
      .join('');
    this.dom.threatCard.innerHTML = `
      <p>${esc(this.level.threat)}</p>
      <div class="threat-tags">${tags}</div>`;
  }

  _renderFactions() {
    const factions = Object.values(this.level.factions).filter(
      (faction) => faction.id !== (this.level.enemyFaction ?? 'brood'),
    );
    this.dom.factionStrip.innerHTML = factions
      .map((faction) => {
        const units = Object.values(this.level.unitTypes)
          .filter((type) => type.race === faction.id)
          .map((type) => type.name)
          .join(' / ');
        return `
          <div class="faction-row" style="--faction-accent:${faction.color}">
            <span class="faction-swatch"></span>
            <div class="faction-copy">
              <strong>${esc(faction.species)} · ${esc(faction.name)}</strong>
              <span>${esc(units)} // ${esc(faction.style)}</span>
            </div>
            <span class="faction-glyph">${icon(FACTION_ICON[faction.id] ?? 'target')}</span>
          </div>`;
      })
      .join('');
  }

  _renderIntro() {
    const level = this.level;
    this.dom.introOp.textContent = `${level.opCode} // ${level.codeName}`;
    this.dom.introCopy.innerHTML = level.briefing
      .slice(0, 3)
      .map((paragraph) => `<p>${esc(paragraph)}</p>`)
      .join('');
    this.dom.introObjective.textContent = level.objectives.primary.title;
    this.dom.introObjectiveSub.textContent = '行动窗口已解除 · 城市节点争夺';
    const factions = Object.values(level.factions).filter(
      (faction) => faction.id !== (level.enemyFaction ?? 'brood'),
    );
    this.dom.introFactions.innerHTML = factions
      .map((faction) => {
        const type = Object.values(level.unitTypes).find(
          (unit) => unit.race === faction.id,
        );
        return `
          <div class="intro-faction" style="--faction-accent:${faction.color}">
            <span class="intro-faction-swatch"></span>
            <div class="intro-faction-copy">
              <strong>${esc(faction.species)} · ${esc(faction.name)}</strong>
              <span>${esc(type?.name ?? '')} // ${esc(faction.doctrine)}</span>
            </div>
            <span class="intro-faction-symbol">${icon(
              FACTION_ICON[faction.id] ?? 'target',
            )}</span>
          </div>`;
      })
      .join('');
    this.dom.introOverlay.hidden = false;
    this.dom.resultOverlay.hidden = true;
    this.dom.helpOverlay.hidden = true;
  }

  _tickClock() {
    const now = new Date();
    this.dom.hudClock.textContent = `${pad(now.getHours())}:${pad(
      now.getMinutes(),
    )}:${pad(now.getSeconds())}`;
  }

  setBattle(battle) {
    this.hideUnitPopover();
    this.hideStory();
    this.battle = battle;
    this.dom.statusSeed.textContent = `SEED ${battle ? battle.seed.toString(16).toUpperCase() : '----'}`;
    this.clearLog();
    if (battle) this.update(battle, { selectedId: this.selectedId, mode: this.mode });
  }

  setContinueAvailable(available) {
    if (this.dom.btnContinue) this.dom.btnContinue.hidden = !available;
    if (this.dom.btnStart) this.dom.btnStart.hidden = Boolean(available);
  }

  update(battle, state = {}) {
    if (!battle) return;
    this.battle = battle;
    if (state.selectedId !== undefined) this.selectedId = state.selectedId;
    if (state.mode !== undefined) this.mode = state.mode;
    this.busy = Boolean(state.busy);
    const selected = battle.getUnitById(this.selectedId);
    const liveSelected = selected?.alive ? selected : null;
    const phase = battle.phase ?? 'setup';
    const aliveHostiles = battle
      .getHostiles()
      .filter((unit) => unit.alive && !unit.objective);

    this.dom.stripRound.textContent =
      battle.round > 0 ? `R${pad(battle.round)}` : '--';
    this.dom.stripHostiles.textContent = String(aliveHostiles.length);
    this.dom.stripThreat.textContent = this._threatLabel(battle, phase, aliveHostiles.length);
    this.dom.stripThreat.className =
      phase === 'enemy' || aliveHostiles.length >= 8 ? 'red' : 'amber';
    this.dom.stripUplink.textContent = this.busy
      ? 'BUSY'
      : phase === 'enemy'
        ? 'JAMMED'
        : phase === 'player'
          ? 'SYNC'
          : 'STANDBY';
    this.dom.stripUplink.className =
      phase === 'enemy' || this.busy ? 'amber' : 'green';

    const phaseBlock = this.dom.phaseBlock;
    phaseBlock.classList.remove('player', 'enemy', 'ended');
    phaseBlock.classList.add(phase);
    this.dom.stripPhase.textContent = PHASE_LABEL[phase] ?? '未知状态';
    this.dom.phaseLed.className = 'led';
    if (phase === 'player') this.dom.phaseLed.classList.add('led-green');
    else if (phase === 'enemy') this.dom.phaseLed.classList.add('led-red');
    else if (phase === 'ended') this.dom.phaseLed.classList.add('led-amber');
    else this.dom.phaseLed.classList.add('led-cyan');

    this.dom.btnEndTurn.disabled =
      phase !== 'player' || this.busy || Boolean(battle.endState);
    this.dom.btnEndTurn.title =
      phase === 'player'
        ? `结束当前回合，让${this.level.enemyShort ?? '敌军'}行动`
        : '当前无法结束回合';

    const canAct = phase === 'player' && !this.busy && !battle.endState;
    for (const button of this.dom.modeButtons) {
      button.disabled = !canAct || !liveSelected;
      const active = button.dataset.mode === this.mode && Boolean(liveSelected);
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    }

    this._renderRoster(battle, liveSelected?.id ?? null);
    this._renderOrders(liveSelected, battle);
    this._renderEngagementRail(liveSelected, battle, state);
    this._renderDevices(battle, liveSelected, state);
    this._renderSelection(liveSelected, battle, state);
    this._renderStats(battle);
    this._renderTargetFeed(state);
    this._updateObjectiveStatuses(battle, phase);
    this.dom.logRound.textContent = `R${pad(Math.max(0, battle.round))}`;
    this._setHint(this._defaultHint(phase, liveSelected), state.hint, state.hintTone);
    this.dom.linkStatus.textContent = this.busy || phase === 'enemy' ? 'LINK BUSY' : 'LINK STABLE';
    this.dom.mapHint.textContent =
      phase === 'enemy'
        ? '敌军行动中 · 遥测回传 · 拖拽平移'
        : '拖拽平移 · 滚轮缩放 · Q/E 转向 90° · C 蹲姿 · X 射击模式 · 点击单位';
    if (this.popoverUnitId) {
      const live = battle.getUnitById(this.popoverUnitId);
      if (!live?.alive) {
        this.hideUnitPopover();
      } else {
        this._renderUnitPopover(live, battle);
        window.requestAnimationFrame(() => this._positionUnitPopover());
      }
    }
  }

  _threatLabel(battle, phase, count) {
    if (battle.endState) return 'CLOSED';
    if (phase === 'enemy') return 'CRITICAL';
    if (count >= 8) return 'SEVERE';
    if (count >= 6) return 'HIGH';
    if (count > 5) return 'ELEVATED';
    return 'ELEVATED';
  }

  _defaultHint(phase, selected) {
    if (phase === 'setup') return '战术链路尚未建立。';
    if (phase === 'ended') return '行动结束。查看战报或重新部署。';
    if (phase === 'enemy') return '敌军行动中，火控系统保持锁定。';
    if (this.busy) return '指令执行中，等待链路回传。';
    if (!selected) return '选择一支人类小队开始行动。';
    if (selected.ap <= 0) return '该单位本回合行动点已耗尽，可选择其他单位。';
    if (this.mode === 'move') {
      if (selected.hasMoved) return '该单位本回合已移动。切换攻击或技能模式。';
      const roofMoves = this.battle?.roofMovesFor?.(selected);
      if (roofMoves && (roofMoves.ascend.length || roofMoves.descend.length)) {
        return '移动模式：点击街格移动，或点击金色屋顶格上楼 / 青色街格下楼（各 1 AP）。';
      }
      return '移动模式：点击高亮格移动，消耗 1 AP。';
    }
    if (this.mode === 'attack') {
      return selected.hasAttacked
        ? '该单位本回合已开火。切换移动或技能模式。'
        : '攻击模式：点击射程内敌军开火，消耗 1 AP。';
    }
    if (this.mode === 'ability') {
      return '技能模式：根据技能选择敌军、友军或高亮格。';
    }
    return '选择行动模式。';
  }

  _setHint(defaultText, override, tone = '') {
    this.dom.orderHint.textContent = override || defaultText;
    this.dom.orderHint.className = 'order-hint';
    if (tone) this.dom.orderHint.classList.add(tone);
  }

  _renderRoster(battle, selectedId) {
    this._renderTeamAvatars(battle, selectedId);
    if (!battle) {
      this.dom.roster.innerHTML = '';
      return;
    }
    const players = battle.getPlayerUnits();
    this.dom.roster.innerHTML = players
      .map((unit) => {
        const faction = unit.faction;
        const hpRatio = percent(unit.hp, unit.maxHp);
        const ready =
          unit.alive && unit.ap > 0 && (!unit.hasMoved || !unit.hasAttacked)
            ? 'is-ready'
            : '';
        const spent = unit.alive && unit.ap <= 0 ? 'is-done' : '';
        const stateLabel = !unit.alive
          ? 'SIGNAL LOST'
          : unit.ap <= 0
            ? 'SPENT'
            : 'READY';
        return `
          <button type="button" role="listitem"
            class="roster-card ${unit.id === selectedId ? 'is-selected' : ''} ${
              !unit.alive ? 'is-dead' : ready || spent
            }"
            style="--unit-accent:${faction.color}"
            data-unit-id="${unit.id}"
            ${!unit.alive ? 'disabled' : ''}>
            <span class="roster-top">
              <span class="roster-tag">${esc(unit.tag)}</span>
              <span class="roster-kind" title="${esc(billetLabel(unit))}" aria-hidden="true">${roleIcon(
                roleForUnit(unit),
              )}</span>
              <span class="roster-state">${stateLabel}</span>
            </span>
            <span class="roster-name">${esc(unitLabel(unit))}</span>
            <span class="roster-role" title="${esc(squadLine(unit))}">${esc(
              unit.squad
                ? `${unit.squad.designation} · ${unit.squad.pax} PAX`
                : unit.role,
            )}</span>
            <span class="roster-bar"><span style="width:${hpRatio}%"></span></span>
            <span class="roster-foot">
              <span>HP ${unit.hp}/${unit.maxHp}${unit.shield ? ` +${unit.shield}` : ''}</span>
              <span>AP <b>${unit.ap}</b>/${unit.maxAp}</span>
            </span>
          </button>`;
      })
      .join('');
  }

  _renderTeamAvatars(battle, selectedId) {
    const strip = this.dom.teamAvatarStrip;
    if (!strip) return;
    const players = battle?.getPlayerUnits() ?? [];
    strip.hidden = players.length === 0;
    strip.innerHTML = players
      .map(
        (unit) => `
        <button type="button"
          class="team-avatar ${unit.id === selectedId ? 'is-selected' : ''}"
          style="--unit-accent:${unit.faction?.color ?? 'var(--phosphor)'}"
          data-unit-id="${unit.id}"
          aria-label="查看 ${esc(unit.tag)} ${esc(unitLabel(unit))} 的头像与档案"
          aria-description="单击选择，双击查看速览"
          aria-pressed="${unit.id === selectedId ? 'true' : 'false'}"
          title="${esc(unit.tag)} · ${esc(unitLabel(unit))}"
          ${!unit.alive ? 'disabled' : ''}>
          ${portraitMarkup(unit, 'mini')}
        </button>`,
      )
      .join('');
  }

  _renderOrders(selected) {
    if (!selected) {
      this.dom.ordersSelected.innerHTML =
        '<span class="orders-empty">未选择单位 // NO UNIT SELECTED</span>';
      return;
    }
    const accent = selected.faction.color;
    const hpRatio = percent(selected.hp, selected.maxHp);
    const pips = Array.from({ length: selected.maxAp }, (_, index) => {
      return `<i class="${index < selected.ap ? 'on' : ''}"></i>`;
    }).join('');
    this.dom.ordersSelected.innerHTML = `
      <div class="orders-chip" style="--unit-accent:${accent}">
        <span class="orders-chip-tag">${esc(selected.tag)}</span>
        <div class="orders-chip-name">
          <strong>${esc(unitLabel(selected))}</strong>
          <span>${esc(squadLine(selected))}</span>
        </div>
        <div class="orders-chip-bars">
          <div class="orders-hp"><span style="width:${hpRatio}%"></span></div>
          <div class="orders-ap" aria-label="行动点 ${selected.ap}/${selected.maxAp}">${pips}</div>
        </div>
      </div>`;
  }

  _renderEngagementRail(unit, battle, state = {}) {
    if (!this.dom.engagementRail) return;
    if (!unit) {
      this.dom.engagementRail.innerHTML = `
        <span class="rail-empty">快速交战 // 选择单位以启用指令</span>`;
      return;
    }

    const weapon = unit.weapon ?? unit.type?.weapon ?? null;
    const mode =
      weapon?.modes?.[unit.fireMode] ??
      weapon?.modes?.[weapon?.defaultMode] ??
      Object.values(weapon?.modes ?? {})[0] ??
      null;
    const ammoSpec = weapon?.ammoTypes?.[unit.ammoType] ?? null;
    const ammoSlot = unit.ammo?.[unit.ammoType] ?? null;
    const ammoLabel = ammoSpec?.name ?? '无弹药';
    const ammoCount = ammoSlot
      ? `${ammoSlot.mag} / ${ammoSlot.reserve}`
      : '— / —';
    const blocked =
      !battle || battle.phase !== 'player' || state.busy || Boolean(battle.endState);
    const canOverwatch = battle?.canOverwatch
      ? battle.canOverwatch(unit)
      : { ok: false, reason: 'NOT_YOUR_TURN' };
    const canBrace = battle?.canBrace
      ? battle.canBrace(unit)
      : { ok: false, reason: 'NOT_YOUR_TURN' };
    const canReload = battle?.canReload
      ? battle.canReload(unit)
      : { ok: false, reason: 'NOT_YOUR_TURN' };
    const onRoof = battle?.isOnRoof ? battle.isOnRoof(unit) : Boolean(unit.onRoof);
    const roofCheck =
      battle?.roofCheck && !blocked
        ? battle.roofCheck(unit, onRoof ? 'descend' : 'ascend')
        : { ok: false, reason: 'NOT_YOUR_TURN' };
    const reasonFor = (check, fallback) =>
      check.ok ? '' : battle?.describeFailure?.(check.reason) ?? fallback;
    const button = (command, label, check, fallback) => `
      <button class="rail-command" type="button" data-command="${command}"
        ${check.ok && !blocked ? '' : 'disabled'}
        title="${esc(reasonFor(check, fallback))}">
        <span>${label}</span><small>1 AP</small>
      </button>`;

    this.dom.engagementRail.innerHTML = `
      <div class="rail-unit">
        <span class="rail-tag">${esc(unit.tag)}</span>
        <span class="rail-kind" aria-hidden="true">${roleIcon(roleForUnit(unit))}</span>
        <strong>${esc(unitLabel(unit))}</strong>
        <span class="rail-ap">AP <b>${unit.ap}</b>/${unit.maxAp}</span>
      </div>
      <div class="rail-weapon">
        <span class="rail-weapon-id">
          <span class="rail-weapon-mark" aria-hidden="true">${weaponIconFor(weapon, 'weapon-icon--rail')}</span>
          <span class="rail-weapon-name" title="${esc(weapon?.name ?? '无武器')}">${esc(weapon?.name ?? '无武器')}</span>
        </span>
        <span class="rail-ammo"><b>${ammoCount}</b><small>${esc(ammoLabel)} · ${esc(mode?.label ?? '单发')}</small></span>
      </div>
      <div class="rail-actions">
        ${button('reload', '换弹', canReload, '当前无法换弹')}
        ${button('overwatch', '警戒', canOverwatch, '当前无法警戒')}
        ${button('brace', '据守', canBrace, '当前无法据守')}
        ${button(
          onRoof ? 'descend' : 'ascend',
          onRoof ? '下楼' : '上楼',
          roofCheck,
          onRoof ? '当前无法下楼' : '当前无法上楼',
        )}
      </div>`;
  }

  _renderSelection(unit, battle, state) {
    const inspected = state?.inspectUnit ?? null;
    const shown = inspected ?? unit;
    if (!shown) {
      this._setSelectionHeader('SELECTED SQUAD', '小队档案');
      this.dom.selectionDetail.innerHTML = `
        <div class="empty-state">
          <span class="empty-glyph">${icon('squad')}</span>
          <p>点击地图上的小队，或使用下方编队卡查看完整档案；右键地图单位可直接侦察。四支小队各自拥有 2 AP 行动指令。</p>
        </div>`;
      return;
    }
    const type = shown.type;
    const ability = type.ability;
    const accent = shown.faction.color;
    const hpRatio = percent(shown.hp, shown.maxHp);
    const cooldown = shown.cooldown;
    const isPlayerUnit = shown.side === 'player';
    const isSelected = Boolean(unit && unit.id === shown.id);
    if (isPlayerUnit) {
      this._setSelectionHeader(
        isSelected ? 'SELECTED SQUAD' : 'RECON SQUAD',
        isSelected ? '小队档案' : '侦察档案',
      );
    } else {
      this._setSelectionHeader('HOSTILE DOSSIER', '敌方档案');
    }
    const weapon = type.weapon ?? shown.weapon ?? null;
    const mode =
      weapon?.modes?.[shown.fireMode] ??
      weapon?.modes?.[weapon.defaultMode] ??
      Object.values(weapon?.modes ?? {})[0] ??
      null;
    const ammoSpec = weapon?.ammoTypes?.[shown.ammoType] ?? null;
    const ammoSlot = shown.ammo?.[shown.ammoType] ?? null;
    const weaponProfile =
      weapon && Number.isFinite(weapon.damage) ? weapon : null;
    const effectiveDamage = weaponProfile
      ? weaponProfile.damage + (mode?.damage ?? 0) + (ammoSpec?.damage ?? 0)
      : (shown.damage ?? 0);
    const crouched = isCrouched(shown);
    const effectiveAccuracy =
      (weaponProfile
        ? weaponProfile.accuracy + (mode?.accuracy ?? 0)
        : (shown.accuracy ?? 0)) + (crouched ? RULES.crouchAccuracy : 0);
    const effectiveEvasion =
      (shown.evasion ?? 0) + (crouched ? RULES.crouchEvasion : 0);
    const effectivePierce = weaponProfile
      ? (weaponProfile.pierce ?? 0) +
        (mode?.pierce ?? 0) +
        (ammoSpec?.pierce ?? 0)
      : (shown.pierce ?? 0);
    const effectiveCrit = weaponProfile
      ? (weaponProfile.crit ?? 0) +
        (mode?.crit ?? 0) +
        (ammoSpec?.crit ?? 0)
      : (shown.crit ?? 0);
    const effectiveSuppress = weaponProfile
      ? (weaponProfile.suppress ?? 0) + (mode?.suppress ?? 0)
      : (shown.suppress ?? 0);
    const morale = shown.morale;
    const moralePct = morale == null ? 0 : percent(morale, shown.maxMorale ?? 100);
    const moraleTier =
      morale == null ? null : morale < 25 ? 'pinned' : morale < 50 ? 'shaken' : 'steady';
    const moraleLabel =
      moraleTier === 'pinned'
        ? 'PINNED / 命中 −20'
        : moraleTier === 'shaken'
          ? 'SHAKEN / 命中 −10'
          : 'STEADY / 稳定';
    const abilityAmmoReady =
      !ability?.ammoCost || Boolean(ammoSlot && ammoSlot.mag >= ability.ammoCost);
    const abilityReady =
      isPlayerUnit &&
      ability &&
      cooldown <= 0 &&
      shown.ap > 0 &&
      abilityAmmoReady;
    const overwatchCheck = isSelected && battle?.canOverwatch
      ? battle.canOverwatch(shown)
      : { ok: false, reason: 'NOT_YOUR_TURN' };
    const braceCheck = isSelected && battle?.canBrace
      ? battle.canBrace(shown)
      : { ok: false, reason: 'NOT_YOUR_TURN' };
    const reloadCheck = isSelected && battle?.canReload
      ? battle.canReload(shown)
      : { ok: false, reason: 'NOT_YOUR_TURN' };
    const commandBlocked = !battle || battle.phase !== 'player' || state.busy;
    const stanceCheck =
      isSelected && battle?.canToggleCrouch
        ? battle.canToggleCrouch(shown)
        : { ok: false, reason: 'NOT_YOUR_TURN' };
    const stanceBlocked = !stanceCheck.ok || state.busy;
    const stanceAddsAp = !shown.stanceTouched && shown.ap > 0;
    const stanceTitle = stanceBlocked
      ? state.busy
        ? '指令执行中，等待链路回传'
        : battle?.describeFailure?.(stanceCheck.reason) ?? '当前不可切换姿态'
      : crouched
        ? `起身恢复站姿：不消耗 AP，行动点上限回到 ${RULES.baseAp}`
        : `进入蹲姿：命中 +${RULES.crouchAccuracy} · 闪避 +${RULES.crouchEvasion} · 行动点上限 +${RULES.crouchApBonus}${
            stanceAddsAp ? ` · 本回合立即 +${RULES.crouchApBonus} AP` : ''
          }`;
    const onRoof = battle?.isOnRoof ? battle.isOnRoof(shown) : Boolean(shown.onRoof);
    const ascendCheck =
      isSelected && battle?.roofCheck
        ? battle.roofCheck(shown, 'ascend')
        : { ok: false, reason: 'NOT_YOUR_TURN' };
    const descendCheck =
      isSelected && battle?.roofCheck
        ? battle.roofCheck(shown, 'descend')
        : { ok: false, reason: 'NOT_YOUR_TURN' };
    const ascendTitle = ascendCheck.ok
      ? '消耗 1 AP 登上相邻屋顶：射程 +2，屋顶掩体 +15'
      : battle?.describeFailure?.(ascendCheck.reason) ?? '当前不可上楼';
    const descendTitle = descendCheck.ok
      ? '消耗 1 AP 下到相邻空街格（本回合不再移动）'
      : battle?.describeFailure?.(descendCheck.reason) ?? '当前不可下楼';
    const effectiveRange = battle?.rangeFor
      ? onRoof
        ? battle.rangeFor(shown)
        : shown.range ?? weapon?.range ?? 0
      : weapon?.range ?? shown.range;
    const overwatchTitle = overwatchCheck.ok
      ? '结束本回合行动，敌军移动时触发反应射击'
      : battle?.describeFailure?.(overwatchCheck.reason) ?? '当前不可用';
    const braceTitle = braceCheck.ok
      ? '结束本回合行动，获得 +15 掩体直到下个玩家回合'
      : battle?.describeFailure?.(braceCheck.reason) ?? '当前不可用';
    const reloadTitle = reloadCheck.ok
      ? '消耗 1 AP，从备弹中补满当前弹匣'
      : battle?.describeFailure?.(reloadCheck.reason) ?? '当前不可用';
    const traits = type.traits ?? [];
    const statusTiles = [];
    const addStatusTile = (tone, code, label, detail) => {
      statusTiles.push(
        `<div class="status-tile tone-${tone}">
          <span class="status-tile-code">${code}</span>
          <strong class="status-tile-label">${label}</strong>
          <small class="status-tile-detail">${detail}</small>
        </div>`,
      );
    };
    if (shown.shield > 0) {
      addStatusTile('info', 'SHIELD', `护盾 ${shown.shield}`, '优先吸收伤害');
    }
    if (shown.marked > 0) {
      addStatusTile(
        'bad',
        'MARKED',
        `被标记 ${shown.marked}T`,
        `敌方命中 +${RULES.markedAccuracy} · 受伤 +${RULES.markedDamage}`,
      );
    }
    if (shown.suppressed > 0) {
      addStatusTile(
        'bad',
        'SUPPRESSED',
        `压制 ${shown.suppressed}T`,
        `命中 −${RULES.suppressedAccuracy} · 禁止警戒`,
      );
    }
    if (shown.overwatch) {
      addStatusTile(
        'info',
        'OVERWATCH',
        '警戒射击',
        `反应射击 · 命中 −${RULES.overwatchAccuracy}`,
      );
    }
    if (shown.braced) {
      addStatusTile('good', 'BRACED', '据守', `掩体 +${RULES.braceCover}`);
    }
    if (onRoof) {
      const roof = battle?.roofAccessAt?.(shown.x, shown.y);
      addStatusTile(
        'good',
        'ROOF',
        `屋顶 ${esc(roof?.code ?? '')}`,
        `射程 +${RULES.rooftopRangeBonus} · 掩体 +${RULES.rooftopCoverBonus}`,
      );
    }
    if (shown.objective) addStatusTile('warn', 'OBJECTIVE', '任务目标', '优先处理固定目标');
    if (shown.immobile) addStatusTile('neutral', 'IMMOBILE', '固定', '无法移动');
    if (shown.hasMoved) addStatusTile('neutral', '已移动', '已移动', '本回合不可再移动');
    if (shown.hasAttacked) addStatusTile('neutral', '已开火', '已开火', '本回合不可再射击');
    if (battle?.tile(shown.x, shown.y)?.elevation > 0) {
      addStatusTile('good', 'HIGH GROUND', '高地', `命中 +${RULES.highGroundBonus}`);
    }
    if (isPlayerUnit && shown.ap <= 0) {
      addStatusTile('warn', 'AP EXHAUSTED', '行动点耗尽', '等待下回合补充');
    }
    if (moraleTier === 'shaken') {
      addStatusTile('warn', 'SHAKEN', '士气动摇', '命中 −10');
    }
    if (moraleTier === 'pinned') {
      addStatusTile('bad', 'PINNED', '士气崩溃', '命中 −20');
    }
    const activeStatusCount = statusTiles.length + (crouched ? 1 : 0);
    const stanceButton =
      isPlayerUnit && isSelected
        ? `<button class="stance-toggle" type="button" data-action="stance" aria-pressed="${
            crouched ? 'true' : 'false'
          }" ${stanceBlocked ? 'disabled' : ''} title="${esc(stanceTitle)}">
            <span class="stance-toggle-copy"><b>${crouched ? '起身' : '进入蹲姿'}</b><small>${
              crouched
                ? '恢复站姿 · 不消耗 AP'
                : stanceAddsAp
                  ? `+${RULES.crouchApBonus} AP · 命中 +${RULES.crouchAccuracy}`
                  : `命中 +${RULES.crouchAccuracy} · 闪避 +${RULES.crouchEvasion}`
            }</small></span>
            <kbd>C</kbd>
          </button>`
        : '';
    const stanceEffect = isPlayerUnit
      ? crouched
        ? `命中 +${RULES.crouchAccuracy} · 被命中 −${RULES.crouchEvasion} · AP 上限 ${RULES.baseAp + RULES.crouchApBonus}`
        : `标准姿态 · AP 上限 ${RULES.baseAp}`
      : '敌方单位 · 基础姿态';
    const statusBoardMarkup = `
      <div class="status-board ${crouched ? 'is-crouched' : ''}" role="group" aria-label="当前状态总览">
        <div class="status-board-head">
          <span><i class="status-board-led" aria-hidden="true"></i>FIELD STATUS // 状态总览</span>
          <b>${pad(activeStatusCount)} ACTIVE</b>
        </div>
        <div class="status-grid">
          <div class="status-tile status-stance ${crouched ? 'is-active tone-good' : 'tone-neutral'}">
            <div class="status-stance-copy">
              <span class="status-tile-code">STANCE // 姿态</span>
              <strong class="status-tile-label">${crouched ? '蹲姿' : '站姿'} <em>${
                crouched ? 'CROUCHED' : 'STANDING'
              }</em></strong>
              <small class="status-tile-detail">${stanceEffect}</small>
            </div>
            ${stanceButton}
          </div>
          ${statusTiles.join('')}
        </div>
      </div>`;

    const abilityMarkup = ability
      ? `<div class="ability-box">
          <div class="ability-top">
            <strong>${icon(
              ability.id === 'suppress_fire'
                ? 'suppress'
                : ability.id === 'aimed_shot'
                  ? 'aimed_shot'
                  : 'mark',
            )} ${esc(ability.name)}</strong>
            <span class="ability-code">${esc(ability.code)}</span>
          </div>
          <p>${esc(ability.description)}</p>
          <div class="ability-action">
            <span class="ability-cd ${cooldown <= 0 ? 'ready' : ''}">
              ${
                cooldown > 0
                  ? `COOLDOWN // ${cooldown} TURN${cooldown > 1 ? 'S' : ''}`
                  : abilityReady
                    ? `READY // 1 AP${ability.ammoCost ? ` · ${ability.ammoCost} RDS` : ''}`
                    : abilityAmmoReady
                      ? 'STANDBY'
                      : 'NO AMMO'
              }
            </span>
            <button class="link-btn" type="button" data-action="ability" ${
              abilityReady && isSelected && !commandBlocked ? '' : 'disabled'
            }>进入技能模式</button>
          </div>
        </div>`
      : '';

    const loadoutLocked = !isSelected || commandBlocked;
    const weaponClass = weapon?.class ?? '生物武器';
    const modeLabel = mode
      ? `${mode.label} // ${mode.rounds} 发`
      : '单发';
    const magSize = weapon?.magSize ?? 0;
    const ammoName = ammoSpec?.name ?? '—';
    const modeEntries = weapon?.modes ? Object.entries(weapon.modes) : [];
    const activeModeKey = modeEntries.some(([key]) => key === shown.fireMode)
      ? shown.fireMode
      : weapon?.defaultMode ?? modeEntries[0]?.[0];
    const modeIndex = Math.max(
      0,
      modeEntries.findIndex(([key]) => key === activeModeKey),
    );
    const nextMode =
      modeEntries.length > 1 ? modeEntries[(modeIndex + 1) % modeEntries.length] : null;
    const modeModifiers = mode
      ? [
          mode.accuracy
            ? `命中 ${mode.accuracy > 0 ? '+' : ''}${mode.accuracy}`
            : '基准命中',
          mode.damage ? `伤害 ${mode.damage > 0 ? '+' : ''}${mode.damage}` : '',
          mode.pierce ? `穿透 +${mode.pierce}` : '',
          mode.suppress ? `压制 ${mode.suppress}T` : '',
        ]
          .filter(Boolean)
          .join(' · ')
      : '基准命中';
    const fireSwitchTitle = loadoutLocked
      ? '当前无法调整射击模式'
      : nextMode
        ? `切换至 ${nextMode[1].label} · ${nextMode[1].rounds} 发（快捷键 X）`
        : '当前武器只有一种射击模式';
    const fireSwitchMarkup =
      isPlayerUnit && weapon
        ? modeEntries.length > 1
          ? `<div class="fire-switch ${loadoutLocked ? 'is-locked' : ''}">
              <div class="fire-switch-info">
                <span class="fire-switch-kicker">SHOT MODE // 射击模式</span>
                <strong>${esc(mode?.label ?? '单发')} <b>×${mode?.rounds ?? 1}</b></strong>
                <small>${esc(modeModifiers)} · 每次消耗 ${mode?.rounds ?? 1} 发</small>
              </div>
              <button class="fire-switch-btn" type="button" data-action="cycle-mode" ${
                loadoutLocked ? 'disabled' : ''
              } title="${esc(fireSwitchTitle)}">
                <span class="fire-switch-next">切换 <i>→</i> ${esc(nextMode[1].label)} ×${
                  nextMode[1].rounds
                }</span>
                <kbd>X</kbd>
              </button>
            </div>`
          : `<div class="fire-switch is-fixed">
              <div class="fire-switch-info">
                <span class="fire-switch-kicker">SHOT MODE // 射击模式</span>
                <strong>${esc(mode?.label ?? '单发')} <b>×${mode?.rounds ?? 1}</b></strong>
              </div>
              <span class="fire-switch-fixed">单一模式 · 无需切换</span>
            </div>`
        : '';
    const ammoButtons = weapon?.ammoTypes
      ? Object.entries(weapon.ammoTypes)
          .map(
            ([key, spec]) => `<button class="loadout-btn ${
              shown.ammoType === key ? 'active' : ''
            }" type="button" data-action="ammo-type" data-ammo="${esc(key)}" ${
              loadoutLocked ? 'disabled' : ''
            }>${esc(spec.name)}<small>${shown.ammo?.[key]?.reserve ?? 0}</small></button>`,
          )
          .join('')
      : '';
    const ammoMarkup =
      isPlayerUnit && weapon
        ? `<div class="ammo-panel">
            <div class="ammo-head">
              <span>弹药与弹种 // AMMUNITION</span>
              <b>${ammoSlot ? `${ammoSlot.mag}/${magSize} MAG` : 'NO FEED'}</b>
            </div>
            <div class="ammo-counts">
              <div><span>MAGAZINE</span><b>${ammoSlot?.mag ?? 0}<i> / ${magSize}</i></b></div>
              <div><span>RESERVE</span><b>${ammoSlot?.reserve ?? 0}</b></div>
              <div><span>AMMO TYPE</span><b>${esc(ammoName)}</b></div>
            </div>
            <div class="loadout-row">
              <span class="loadout-label">AMMO</span>
              <div class="loadout-options">${ammoButtons}</div>
            </div>
            <div class="ammo-actions">
              <span class="ammo-hint">换弹消耗 1 AP · 每回合自动恢复 3 HP</span>
              <button class="reload-btn" type="button" data-action="reload" ${
                reloadCheck.ok && !commandBlocked ? '' : 'disabled'
              } title="${esc(reloadTitle)}">补充弹匣 <b>${ammoSlot?.mag ?? 0}</b> / ${magSize}</button>
            </div>
          </div>`
        : '';

    const captureMarkup =
      isPlayerUnit && isSelected && battle
        ? battle
            .adjacentDevices(shown)
            .filter((device) => !device.captured)
            .map((device) => {
              const check = battle.canCapture(shown, device);
              return `<div class="capture-box">
                <div class="capture-head">
                  <span>${esc(device.code)} // 城市节点</span>
                  <b>${check.ok ? 'READY' : esc(battle.describeFailure(check.reason))}</b>
                </div>
                <div class="capture-name">${esc(device.name)}</div>
                <p>${esc(device.description)}</p>
                <button class="capture-btn" type="button" data-action="capture" data-device-id="${esc(device.id)}" ${
                  check.ok && !commandBlocked ? '' : 'disabled'
                }>占领节点 <small>1 AP · ${esc(device.effectLabel)}</small></button>
              </div>`;
            })
            .join('')
        : '';
    const commandMarkup = isPlayerUnit
      ? isSelected
        ? `<div class="tactical-actions">
            <button class="order-btn" type="button" data-action="overwatch" ${
              overwatchCheck.ok && !commandBlocked ? '' : 'disabled'
            } title="${esc(overwatchTitle)}"><span>警戒射击</span><small>1 AP · REACTION −15</small></button>
            <button class="order-btn" type="button" data-action="brace" ${
              braceCheck.ok && !commandBlocked ? '' : 'disabled'
            } title="${esc(braceTitle)}"><span>据守</span><small>1 AP · COVER +15</small></button>
            ${
              onRoof
                ? `<button class="order-btn roof-btn" type="button" data-action="descend" ${
                    descendCheck.ok && !commandBlocked ? '' : 'disabled'
                  } title="${esc(descendTitle)}"><span>下楼</span><small>1 AP · 移至相邻街格</small></button>`
                : `<button class="order-btn roof-btn" type="button" data-action="ascend" ${
                    ascendCheck.ok && !commandBlocked ? '' : 'disabled'
                  } title="${esc(ascendTitle)}"><span>上楼</span><small>1 AP · 射程 +2 · 掩体 +15</small></button>`
            }
          </div>`
        : '<p class="inspect-note">侦察档案。选择该单位后可下达行动指令。</p>'
      : '';

    const unitRoleKey = roleForUnit(shown);
    const unitRole = roleMeta(unitRoleKey);

    this.dom.selectionDetail.innerHTML = `
      <div class="unit-detail ${isPlayerUnit ? 'friendly' : 'hostile'}${
        crouched ? ' is-crouched' : ''
      }" style="--unit-accent:${accent}">
        <div class="detail-head">
          ${portraitMarkup(shown, 'hero')}
          <div class="detail-identity">
            <div class="detail-tagline">
              <span class="detail-tag">${esc(shown.tag)}</span>
              <span class="detail-billet" title="${esc(billetLabel(shown))}">
                ${roleIcon(unitRoleKey)}
                <span>${esc(unitRole.cn)}</span>
                <em>${esc(unitRole.name)}</em>
              </span>
            </div>
            <div class="detail-name">
              <h3>${esc(unitLabel(shown))}</h3>
              <span title="${esc(type.frame)}">${esc(squadLine(shown))}</span>
            </div>
          </div>
          <div class="detail-ap">${
            isPlayerUnit
              ? `AP<b>${shown.ap}</b>/${shown.maxAp}<em>MAG ${ammoSlot?.mag ?? 0}/${magSize}</em>`
              : `RNG<b>${effectiveRange}</b>`
          }</div>
        </div>
        <div class="detail-vitals">
          <div class="detail-hp">
            <div class="hp-bar"><span style="width:${hpRatio}%"></span></div>
            <span class="hp-text">HP ${shown.hp}/${shown.maxHp}</span>
          </div>
          ${
            isPlayerUnit
              ? `<div class="detail-morale ${moraleTier}">
                  <div class="morale-top">
                    <span>MORALE // 士气</span>
                    <b>${morale ?? 0}<i>/100</i></b>
                    <em>${moraleLabel}</em>
                  </div>
                  <div class="morale-bar"><span style="width:${moralePct}%"></span></div>
                </div>`
            : ''
          }
        </div>
        ${statusBoardMarkup}
        ${fireSwitchMarkup}
        ${commandMarkup}
        ${ammoMarkup}
        <div class="detail-stats dossier-stats">
          <div><span>ARMOR</span><b>${shown.armor}</b></div>
          <div><span>EVASION</span><b>${effectiveEvasion}</b></div>
          <div><span>ACCURACY</span><b>${effectiveAccuracy}</b></div>
          <div><span>RANGE</span><b>${effectiveRange}</b></div>
          <div><span>OPTIMAL</span><b>${weapon?.optimal ?? shown.optimal ?? shown.range}</b></div>
          <div><span>MOVE</span><b>${shown.move}</b></div>
        </div>
        <div class="weapon-card">
          <div class="weapon-head">
            <span>主武器 // FIRE PROFILE</span>
            <b>${esc(weapon?.code ?? 'BIOFORM')}</b>
          </div>
          <div class="weapon-lockup">
            <span class="weapon-mark" aria-hidden="true">${weaponIconFor(weapon, 'weapon-icon--card')}</span>
            <div class="weapon-identity">
              <div class="weapon-name">${esc(weapon?.name ?? '生物武器')}</div>
              <div class="weapon-subline">
                <span>${esc(weaponClass)}</span>
                <span>${esc(modeLabel)}</span>
                <span>${esc(ammoName)}</span>
              </div>
            </div>
          </div>
          <div class="weapon-line">
            <span>DMG <b>${effectiveDamage}</b></span>
            <span>PIERCE <b>${effectivePierce}</b></span>
            <span>CRIT <b>${Math.round(effectiveCrit * 100)}%</b></span>
            <span>SUPPRESS <b>${effectiveSuppress ? `${effectiveSuppress}T` : '—'}</b></span>
          </div>
          <p>${esc(weapon?.blurb ?? type.bio ?? '')}</p>
        </div>
        ${captureMarkup}
        ${
          traits.length
            ? `<div class="detail-traits">${traits
                .map((trait) => `<span class="chip">${esc(trait)}</span>`)
                .join('')}</div>`
            : ''
        }
        <p class="detail-bio">${esc(type.bio ?? shown.faction.blurb)}</p>
        <div class="detail-rule"></div>
        <div class="tactical-head">
          <span>交战指令 // ENGAGEMENT</span>
          <span>${isPlayerUnit ? (isSelected ? 'SELECTED' : 'RECON') : 'HOSTILE DOSSIER'}</span>
        </div>
        ${abilityMarkup}
      </div>`;
    const abilityButton = this.dom.selectionDetail.querySelector('[data-action="ability"]');
    if (abilityButton) {
      abilityButton.disabled = !(abilityReady && isSelected && !commandBlocked);
    }
  }

  _setSelectionHeader(kicker, cn) {
    if (!this.dom.selectionKicker) return;
    this.dom.selectionKicker.textContent = kicker;
    this.dom.selectionCn.textContent = cn;
  }

  isUnitPopoverOpen() {
    return Boolean(this.dom.unitPopover && !this.dom.unitPopover.hidden);
  }

  showUnitPopover(unit, battle, anchor = null) {
    if (!unit?.alive || !this.dom.unitPopover) return;
    this.dom.unitPopover.style.setProperty(
      '--unit-accent',
      unit.faction?.color ?? 'var(--phosphor)',
    );
    this.popoverUnitId = unit.id;
    this.popoverAnchor = anchor;
    this._renderUnitPopover(unit, battle);
    this.dom.unitPopover.hidden = false;
    window.requestAnimationFrame(() => this._positionUnitPopover());
  }

  hideUnitPopover() {
    if (!this.dom.unitPopover) return;
    this.dom.unitPopover.hidden = true;
    this.popoverUnitId = null;
    this.popoverAnchor = null;
  }

  _positionUnitPopover() {
    const card = this.dom.unitPopover;
    if (!card || card.hidden) return;
    const anchor = this.popoverAnchor;
    if (!anchor) return;
    card.style.left = '0px';
    card.style.top = '0px';
    const rect = card.getBoundingClientRect();
    const gap = 14;
    const edge = 10;
    const field = document.querySelector('.field');
    const fieldRect = field?.getBoundingClientRect();
    const bounds =
      fieldRect && fieldRect.width > 320 && fieldRect.height > 260
        ? {
            left: fieldRect.left + edge,
            right: fieldRect.right - edge,
            top: fieldRect.top + edge,
            bottom: fieldRect.bottom - edge,
          }
        : {
            left: edge,
            right: window.innerWidth - edge,
            top: edge,
            bottom: window.innerHeight - edge,
          };
    let left = anchor.x + gap;
    if (left + rect.width > bounds.right) {
      left = anchor.x - rect.width - gap;
    }
    // Keep the selected unit itself visible: use the room below the click
    // first, then above it, and only fall back to a clamped overlay.
    const below = anchor.y + gap;
    const above = anchor.y - rect.height - gap;
    let top;
    if (below + rect.height <= bounds.bottom) top = below;
    else if (above >= bounds.top) top = above;
    else top = anchor.y - rect.height * 0.34;
    left = Math.max(bounds.left, Math.min(left, bounds.right - rect.width));
    top = Math.max(bounds.top, Math.min(top, bounds.bottom - rect.height));
    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
  }

  _renderUnitPopover(unit, battle) {
    if (!unit) return;
    const type = unit.type;
    const accent = unit.faction?.color ?? 'var(--phosphor)';
    const isPlayer = unit.side === 'player';
    const weapon = type.weapon ?? unit.weapon ?? null;
    const mode =
      weapon?.modes?.[unit.fireMode] ??
      weapon?.modes?.[weapon.defaultMode] ??
      Object.values(weapon?.modes ?? {})[0] ??
      null;
    const ammoSpec = weapon?.ammoTypes?.[unit.ammoType] ?? null;
    const ammoSlot = unit.ammo?.[unit.ammoType] ?? null;
    const profileWeapon = weapon && Number.isFinite(weapon.damage);
    const damage = profileWeapon
      ? weapon.damage + (mode?.damage ?? 0) + (ammoSpec?.damage ?? 0)
      : (unit.damage ?? 0);
    const crouched = isCrouched(unit);
    const accuracy =
      (profileWeapon ? weapon.accuracy + (mode?.accuracy ?? 0) : (unit.accuracy ?? 0)) +
      (crouched ? RULES.crouchAccuracy : 0);
    const evasion = (unit.evasion ?? 0) + (crouched ? RULES.crouchEvasion : 0);
    const range = weapon?.range ?? unit.range ?? 0;
    const maxHp = unit.maxHp || 1;
    const hpRatio = percent(unit.hp, maxHp);
    const morale = unit.morale;
    const moraleTier =
      morale == null ? null : morale < 25 ? 'pinned' : morale < 50 ? 'shaken' : 'steady';
    const chips = [];
    if (crouched) chips.push('<span class="chip good">CROUCHED · HIT +10 / −10</span>');
    if (unit.shield > 0) chips.push(`<span class="chip good">SHIELD ${unit.shield}</span>`);
    if (unit.marked > 0) chips.push(`<span class="chip warn">MARKED ${unit.marked}T</span>`);
    if (unit.suppressed > 0) chips.push(`<span class="chip bad">SUPPRESSED ${unit.suppressed}T</span>`);
    if (unit.overwatch) chips.push('<span class="chip good">OVERWATCH</span>');
    if (unit.braced) chips.push('<span class="chip good">BRACED +15</span>');
    if (unit.objective) chips.push('<span class="chip bad">OBJECTIVE</span>');
    if (unit.hasMoved) chips.push('<span class="chip">已移动</span>');
    if (unit.hasAttacked) chips.push('<span class="chip">已开火</span>');
    if (moraleTier === 'shaken') chips.push('<span class="chip warn">SHAKEN −10</span>');
    if (moraleTier === 'pinned') chips.push('<span class="chip bad">PINNED −20</span>');
    if (!chips.length) chips.push('<span class="chip">待命</span>');
    const note = isPlayer && type.ability
      ? `${type.ability.name} // ${type.ability.description}`
      : (type.traits ?? []).slice(0, 2).join(' · ') || '移动、射击与掩体状态会实时回传。';
    const factionGlyph = icon(FACTION_ICON[unit.faction?.id] ?? 'target');
    const unitRoleKey = roleForUnit(unit);
    const unitRole = roleMeta(unitRoleKey);
    const weaponName = weapon?.name ?? (unit.objective ? '固定信标' : '—');
    const modeName = mode ? `${mode.label} · ${mode.rounds}R` : weapon ? '单发' : '—';
    const ammoName = ammoSpec?.name ?? '—';

    this.dom.unitPopover.innerHTML = `
      <div class="unit-popover-inner" style="--unit-accent:${accent}">
        <div class="snapshot-head">
          ${
            isPlayer
              ? portraitMarkup(unit, 'pop')
              : `<span class="snapshot-glyph" aria-hidden="true">${factionGlyph}</span>`
          }
          <div class="snapshot-title">
            <span class="snapshot-kicker">${isPlayer ? 'FRIENDLY SQUAD // 小队速览' : 'HOSTILE CONTACT // 敌方速览'}<span class="snapshot-billet">${roleIcon(unitRoleKey)}${esc(unitRole.cn)}</span></span>
            <h3>${esc(unitLabel(unit))} <small>${esc(unit.tag)}</small></h3>
            <p>${esc(squadLine(unit))}</p>
          </div>
          <button class="snapshot-close" type="button" data-popover-close aria-label="关闭单位速览">${icon('close')}</button>
        </div>
        <div class="snapshot-vitals">
          <div class="snapshot-hp">
            <span>HP</span><b>${unit.hp}</b><i>/${maxHp}</i>
            <em>${isPlayer ? `${unit.ap}/${unit.maxAp} AP` : `RNG ${range}`}</em>
          </div>
          <div class="snapshot-hp-bar"><span style="width:${hpRatio}%"></span></div>
          ${
            isPlayer
              ? `<div class="snapshot-morale ${moraleTier}">
                  <div><span>MORALE</span><b>${morale}</b><i>/100</i></div>
                  <div class="snapshot-morale-bar"><span style="width:${percent(morale, 100)}%"></span></div>
                  <em>${moraleTier === 'pinned' ? '崩溃' : moraleTier === 'shaken' ? '动摇' : '稳定'}</em>
                </div>`
              : ''
          }
        </div>
        <div class="snapshot-facts">
          <div class="snapshot-weapon"><span>WEAPON // 武器</span><b title="${esc(weaponName)}">${weaponIconFor(weapon, 'weapon-icon--snapshot')}${esc(weaponName)}</b><small>${esc(modeName)}</small></div>
          ${
            isPlayer
              ? `<div><span>MAG // 弹匣</span><b>${ammoSlot?.mag ?? 0}<i>/${weapon?.magSize ?? 0}</i></b><small>${esc(ammoName)}</small></div>`
              : `<div><span>DAMAGE // 伤害</span><b>${damage}</b><small>${esc(weapon ? '生物武器' : '目标')}</small></div>`
          }
          <div><span>ARMOR</span><b>${unit.armor}</b></div>
          <div><span>EVASION</span><b>${evasion}</b></div>
          <div><span>ACCURACY</span><b>${accuracy}</b></div>
          <div><span>RANGE</span><b>${range}</b></div>
        </div>
        <div class="snapshot-status">${chips.join('')}</div>
        <p class="snapshot-note">${esc(note)}</p>
        <div class="snapshot-foot">
          <span>双击单位查看速览 · 空白处 / Esc 关闭</span>
          <span class="snapshot-selected">${battle?.phase === 'player' ? 'LIVE TELEMETRY' : 'LINK STANDBY'}</span>
        </div>
      </div>`;
  }

  _renderDevices(battle, selectedUnit = null, state = {}) {
    if (!this.dom.deviceList) return;
    const devices = battle?.getDevices?.() ?? (this.level.devices ?? []).map((device) => ({
      ...device,
      captured: false,
      online: true,
    }));
    const held = devices.filter((device) => device.captured).length;
    if (this.dom.cityRailCount) {
      this.dom.cityRailCount.textContent = `${held} / ${devices.length} HELD`;
    }
    if (!devices.length) {
      this.dom.deviceList.innerHTML =
        '<div class="empty-state small"><p>该区域没有可接入的城市节点。</p></div>';
      return;
    }
    this.dom.deviceList.innerHTML = devices
      .map((device) => {
        const contested = battle?.deviceContested?.(device) ?? false;
        const status = device.captured ? 'CAPTURED' : contested ? 'CONTESTED' : 'HOSTILE';
        const adjacent = Boolean(
          selectedUnit &&
            selectedUnit.alive &&
            battle?.adjacentDevices?.(selectedUnit).some((item) => item.id === device.id),
        );
        const check = adjacent ? battle?.canCapture?.(selectedUnit, device) : null;
        const actionable =
          check?.ok && battle?.phase === 'player' && !state?.busy && !battle?.endState;
        const captureLabel = !adjacent
          ? ''
          : device.captured
            ? 'HELD'
            : contested
              ? 'CONTESTED'
              : actionable
                ? 'CAPTURE 1AP'
                : check?.ok
                  ? 'STANDBY'
                  : battle?.describeFailure?.(check?.reason) ?? 'UNAVAILABLE';
        return `<div class="device-row ${device.captured ? 'captured' : ''} ${
          contested ? 'contested' : ''
        } ${adjacent ? 'adjacent' : ''}" title="${esc(device.description ?? '')}">
          <span class="device-mark">${icon('scan')}</span>
          <span class="device-copy">
            <strong>${esc(device.code)} <em>${esc(device.name)}</em></strong>
            <small>${esc(device.effectLabel)}</small>
          </span>
          <span class="device-state">${status}</span>
          ${
            captureLabel
              ? `<button class="device-capture" type="button" data-action="capture" data-device-id="${esc(
                  device.id,
                )}" ${actionable ? '' : 'disabled'}>${esc(captureLabel)}</button>`
              : ''
          }
        </div>`;
      })
      .join('');
  }

  _spawnWindow(battle) {
    if (!battle) return '窗口 R03';
    const next = this.level.spawnRounds.find((round) => round >= battle.round);
    if (!next) return '窗口关闭';
    if (battle.phase === 'enemy' && next === battle.round) {
      return `R${pad(next)} 触发中`;
    }
    return `NEXT R${pad(next)}`;
  }

  _renderStats(battle) {
    const stats = battle?.stats ?? {
      shots: 0,
      hits: 0,
      damageDealt: 0,
      kills: 0,
      unitsLost: 0,
      marks: 0,
    };
    const accuracy = stats.shots > 0 ? Math.round((stats.hits / stats.shots) * 100) : 0;
    const cells = [
      ['SHOTS', stats.shots],
      ['HITS', stats.hits],
      ['ACC', `${accuracy}%`],
      ['DAMAGE', stats.damageDealt],
      ['KILLS', stats.kills],
      ['LOSSES', stats.unitsLost],
    ];
    this.dom.statGrid.innerHTML = cells
      .map(([label, value]) => `<div><span>${label}</span><b>${value}</b></div>`)
      .join('');
  }

  _renderTargetFeed(state) {
    const unit = state?.hoverUnit;
    if (!unit) {
      this.dom.targetFeed.innerHTML = `
        <div class="empty-state small">
          <p>将指针移到单位上，读取命中率与威胁数据。</p>
        </div>`;
      return;
    }
    const profile = state.preview?.profile;
    const chance = Number.isFinite(profile?.chance) ? `${profile.chance}%` : '—';
    const damage = Number.isFinite(profile?.damage) ? profile.damage : '—';
    const faction = unit.faction;
    const valid = profile
      ? (profile.valid ?? state.preview?.valid ?? true)
      : null;
    const selected = this.battle?.getUnitById?.(state.selectedId);
    const weapon = selected?.weapon ?? selected?.type?.weapon;
    const fireMode =
      weapon?.modes?.[selected?.fireMode] ??
      weapon?.modes?.[weapon?.defaultMode] ??
      Object.values(weapon?.modes ?? {})[0];
    const mode = profile?.mode ?? fireMode?.label ?? selected?.fireMode ?? '单发';
    const rounds = Number.isFinite(profile?.rounds)
      ? profile.rounds
      : Number.isFinite(fireMode?.rounds)
        ? fireMode.rounds
        : 1;
    const coverParts = [profile?.terrainCover, profile?.rooftopCover, profile?.braceCover];
    const hasCoverParts = coverParts.some(Number.isFinite);
    const cover = Number.isFinite(profile?.cover)
      ? profile.cover
      : hasCoverParts
        ? coverParts.reduce((total, value) => total + (Number.isFinite(value) ? value : 0), 0)
        : null;
    const coverTier =
      cover == null ? '' : cover <= 0 ? '无掩体' : cover < 10 ? '轻掩体' : cover < 20 ? '中掩体' : '重掩体';
    const fmt = (value) => (Number.isFinite(value) ? String(value) : '—');
    const signed = (value) =>
      Number.isFinite(value) ? `${value > 0 ? '+' : ''}${value}` : '';
    const modifiers = profile
      ? [
          Number.isFinite(profile.accuracy) ? `命中 ${fmt(profile.accuracy)}` : '',
          Number.isFinite(profile.crouchAccuracy) && profile.crouchAccuracy !== 0
            ? `蹲姿命中 ${signed(profile.crouchAccuracy)}`
            : '',
          Number.isFinite(profile.evasion) ? `闪避 ${fmt(profile.evasion)}` : '',
          Number.isFinite(profile.crouchEvasion) && profile.crouchEvasion !== 0
            ? `蹲姿闪避 ${signed(profile.crouchEvasion)}`
            : '',
          Number.isFinite(profile.terrainCover) && profile.terrainCover !== 0
            ? `地形掩体 −${profile.terrainCover}`
            : '',
          Number.isFinite(profile.rooftopCover) && profile.rooftopCover !== 0
            ? `屋顶掩体 −${profile.rooftopCover}`
            : '',
          Number.isFinite(profile.braceCover) && profile.braceCover !== 0
            ? `据守掩体 −${profile.braceCover}`
            : '',
          Number.isFinite(profile.rangePenalty) && profile.rangePenalty !== 0
            ? `射程 −${profile.rangePenalty}`
            : '',
          Number.isFinite(profile.suppressionPenalty) && profile.suppressionPenalty !== 0
            ? `压制 −${profile.suppressionPenalty}`
            : '',
          Number.isFinite(profile.reactionPenalty) && profile.reactionPenalty !== 0
            ? `反应 −${profile.reactionPenalty}`
            : '',
          Number.isFinite(profile.moralePenalty) && profile.moralePenalty !== 0
            ? `士气 −${profile.moralePenalty}`
            : '',
          Number.isFinite(profile.elevationDelta) && profile.elevationDelta !== 0
            ? profile.elevationDelta > 0
              ? `高差 ${signed(profile.elevationDelta)}（高地命中 +${RULES.highGroundBonus}）`
              : `高差 ${signed(profile.elevationDelta)}`
            : '',
          profile.marked ? '标记 +15 命中 / +2 伤害' : '',
          Number.isFinite(profile.packBonus) && profile.packBonus !== 0
            ? `集群 ${signed(profile.packBonus)}`
            : '',
          Number.isFinite(profile.flankBonus) && profile.flankBonus !== 0
            ? `侧袭 ${signed(profile.flankBonus)}`
            : '',
          Number.isFinite(profile.deviceBonus) && profile.deviceBonus !== 0
            ? `装置 ${signed(profile.deviceBonus)}`
            : '',
          Number.isFinite(profile.badLuckBonus) && profile.badLuckBonus !== 0
            ? `逆风 ${signed(profile.badLuckBonus)}`
            : '',
        ].filter(Boolean)
      : [];
    const metrics = [
      [profile ? '命中' : '闪避', profile ? chance : `${unit.evasion ?? '—'}%`, 'hit'],
      [profile ? '伤害' : '护甲', profile ? damage : (unit.armor ?? '—'), 'damage'],
      [profile ? '模式 / 弹耗' : '射程', profile ? `${mode} ×${rounds}` : (unit.range ?? '—'), ''],
    ];
    const distance = Number.isFinite(profile?.distance) ? `${profile.distance}` : '—';
    const optimal = Number.isFinite(profile?.optimal) ? `${profile.optimal}` : '—';
    const note = profile
      ? valid
        ? `距离 ${distance} 格 / 最佳 ${optimal} · ${
            cover == null ? '掩体未知' : `掩体 −${cover}（${coverTier}）`
          }${profile.mode || fireMode ? ` · ${mode} ×${rounds} 发` : ''}`
        : state.preview?.message || '当前无法建立射击解算'
      : '基础威胁读数 · 点击单位查看完整交战档案';
    const breakdown = modifiers.length
      ? `<p class="feed-breakdown"><b>修正</b> ${esc(modifiers.join(' · '))}</p>`
      : '';
    this.dom.targetFeed.innerHTML = `
      <div class="feed-head">
        <span class="feed-swatch" style="background:${faction.color}"></span>
        <div>
          <strong>${esc(unit.name)}</strong>
          <span>${esc(faction.species)} · ${esc(unit.tag)} · ${esc(unit.role)}</span>
        </div>
        <span class="feed-hp">${unit.hp}/${unit.maxHp}${unit.shield ? ` +${unit.shield}` : ''}</span>
        <button class="feed-scan" type="button" data-action="scan" data-unit-id="${esc(
          unit.id,
        )}" title="打开完整单位档案">${icon('scan')}<span>档案</span></button>
      </div>
      <div class="feed-metrics">
        ${metrics
          .map(
            ([label, value, className]) =>
              `<div class="feed-metric ${className}"><span>${esc(label)}</span><b>${esc(value)}</b></div>`,
          )
          .join('')}
      </div>${breakdown}
      <p class="feed-note ${profile ? (valid ? 'valid' : 'invalid') : ''}">${esc(note)}</p>`;
  }

  updateHover(state) {
    this._renderTargetFeed(state ?? {});
  }

  _updateObjectiveStatuses(battle, phase) {
    if (!this.dom.objectiveStatus) return;
    const ended = Boolean(battle.endState);
    const victory = battle.endState?.outcome === 'victory';
    const beacon = battle.getBeacon();
    const devices = battle.getDevices?.() ?? [];
    const captured = devices.filter((device) => device.captured).length;
    const hostilesLeft = battle
      .getHostiles()
      .filter((unit) => unit.alive && !unit.objective).length;
    const primary = ended
      ? victory
        ? 'SECURED'
        : 'FAILED'
      : this.level.objectiveKind === 'eliminate'
        ? `${hostilesLeft} LEFT`
        : beacon?.alive
          ? 'ACTIVE'
          : 'SECURED';
    const secondary = ended
      ? battle.endState.secondary
        ? 'SECURED'
        : 'FAILED'
      : devices.length
        ? `${captured} / ${devices.length}`
        : battle.stats.unitsLost === 0
          ? 'ON TRACK'
          : 'FAILED';
    const constraint = ended
      ? battle.endState.outcome === 'victory'
        ? 'SECURED'
        : 'FAILED'
      : `R${pad(battle.round)} · NO LIMIT`;
    const values = { primary, secondary, constraint };
    for (const key of ['primary', 'secondary', 'constraint']) {
      const status = this.dom.objectiveStatus[key];
      if (status) status.textContent = values[key];
      const item = this.dom.objectiveItems[key];
      if (!item) continue;
      item.classList.toggle(
        'done',
        values[key] === 'SECURED' ||
          values[key] === 'ON TRACK' ||
          (key === 'secondary' && devices.length > 0 && captured === devices.length),
      );
    }
  }

  appendLog(entry) {
    if (!entry) return;
    const row = document.createElement('div');
    row.className = `log-entry tone-${entry.tone ?? 'info'} is-new`;
    const time = document.createElement('span');
    time.className = 'log-time';
    time.textContent = entry.round > 0 ? `R${pad(entry.round)}` : 'SYS';
    const phase = document.createElement('span');
    phase.className = 'log-phase';
    phase.textContent = PHASE_CODE[entry.phase] ?? '·';
    const text = document.createElement('span');
    text.className = 'log-text';
    text.textContent = entry.text;
    text.title = entry.text;
    row.append(time, phase, text);
    this.dom.logLines.append(row);
    this.logCount += 1;
    while (this.dom.logLines.children.length > 90) {
      this.dom.logLines.firstElementChild?.remove();
    }
    this.dom.logLines.scrollTop = this.dom.logLines.scrollHeight;
    this.dom.logRound.textContent = `R${pad(Math.max(0, entry.round))}`;
  }

  clearLog() {
    this.dom.logLines.innerHTML = '';
    this.logCount = 0;
    this.dom.logRound.textContent = 'R00';
  }

  setMode(mode) {
    this.mode = mode;
    for (const button of this.dom.modeButtons) {
      const active = button.dataset.mode === mode;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    }
  }

  setSoundMuted(muted) {
    this.dom.btnSound.classList.toggle('muted', muted);
    this.dom.btnSound.setAttribute('aria-pressed', String(muted));
    const label = this.dom.btnSound.querySelector('.tool-label');
    if (label) label.textContent = muted ? 'MUTED' : 'AUDIO';
    const glyph = this.dom.btnSound.querySelector('.tool-icon');
    if (glyph) glyph.innerHTML = icon(muted ? 'audio_off' : 'audio');
  }

  showHelp() {
    this.hideBriefing();
    this.hideUnitPopover();
    window.clearTimeout(this.toastTimer);
    this.dom.toast.classList.remove('show');
    this.dom.helpOverlay.hidden = false;
  }

  hideHelp() {
    this.dom.helpOverlay.hidden = true;
  }

  toggleHelp() {
    if (this.isHelpOpen()) this.hideHelp();
    else this.showHelp();
  }

  isHelpOpen() {
    return !this.dom.helpOverlay.hidden;
  }

  showBriefing() {
    if (!this.dom.briefOverlay) return;
    this.hideUnitPopover();
    this.dom.briefOverlay.hidden = false;
    this.dom.btnCloseBrief?.focus?.({ preventScroll: true });
  }

  hideBriefing() {
    if (!this.dom.briefOverlay || this.dom.briefOverlay.hidden) return;
    this.dom.briefOverlay.hidden = true;
    this.dom.briefLaunch?.focus?.({ preventScroll: true });
  }

  isBriefingOpen() {
    return Boolean(this.dom.briefOverlay && !this.dom.briefOverlay.hidden);
  }

  isIntroOpen() {
    return !this.dom.introOverlay.hidden;
  }

  isResultOpen() {
    return !this.dom.resultOverlay.hidden;
  }

  showIntro() {
    this.hideBriefing();
    this.dom.introOverlay.hidden = false;
  }

  hideIntro() {
    this.dom.introOverlay.hidden = true;
  }

  isStoryOpen() {
    return !this.dom.storyOverlay.hidden;
  }

  showStory(lines, onComplete) {
    if (!lines?.length) {
      onComplete?.();
      return;
    }
    this.hideUnitPopover();
    this.hideBriefing();
    this.hideIntro();
    this.hideHelp();
    this.hideResult();
    this.story = { lines, index: 0, onComplete };
    this.dom.storyOverlay.hidden = false;
    this._renderStoryLine();
    this.dom.storyNext.focus?.({ preventScroll: true });
  }

  _renderStoryLine() {
    if (!this.story) return;
    const { lines, index } = this.story;
    const line = lines[index];
    const last = index === lines.length - 1;
    const sideLabel =
      line.side === 'player'
        ? 'CONCORD // 协约'
        : line.side === 'enemy'
          ? 'ASH FRONT // 灰烬'
          : 'OVERWATCH // 链路';
    const portrait = line.portrait
      ? { src: line.portrait, alt: `${line.speaker} 识别像` }
      : portraitForType(line.unitType);
    this.dom.storySide.textContent = sideLabel;
    this.dom.storySide.className = `story-side ${line.side ?? 'system'}`;
    this.dom.storySpeaker.textContent = line.speaker;
    this.dom.storyRole.textContent = line.role ?? '';
    this.dom.storyText.textContent = line.text;
    this.dom.storyCode.textContent = line.code ?? `TRANSMISSION ${pad(index + 1)}`;
    this.dom.storyProgress.textContent = `${pad(index + 1)} / ${pad(lines.length)}`;
    this.dom.storyPortrait.className = `story-portrait ${line.side ?? 'system'}`;
    this.dom.storyPortrait.innerHTML = portrait?.src
      ? `<div class="story-portrait-frame" style="--story-focus:${esc(portrait.focal ?? '50% 28%')}">
          <img src="${esc(portrait.src)}" alt="${esc(portrait.alt ?? line.speaker)}" draggable="false">
          <span class="story-portrait-scan" aria-hidden="true"></span>
          <span class="story-portrait-caption">${esc(line.code ?? 'IDENT // VERIFIED')}</span>
        </div>`
      : `<div class="story-portrait-fallback"><b>${esc((line.speaker ?? '//').slice(0, 2).toUpperCase())}</b><span>${esc(line.role ?? 'NO IMAGE')}</span></div>`;
    this.dom.storyNext.querySelector('.primary-btn-label').textContent = last
      ? '进入战场'
      : '继续';
    this.dom.storyNext.querySelector('.primary-btn-sub').textContent = last
      ? 'DEPLOY TO NORTHBANK'
      : 'NEXT TRANSMISSION';
  }

  advanceStory() {
    if (!this.story) return;
    if (this.story.index < this.story.lines.length - 1) {
      this.story.index += 1;
      this._renderStoryLine();
      return;
    }
    this._completeStory();
  }

  skipStory() {
    if (this.story) this._completeStory();
  }

  _completeStory() {
    const callback = this.story?.onComplete;
    this.story = null;
    this.dom.storyOverlay.hidden = true;
    callback?.();
  }

  hideStory() {
    this.story = null;
    this.dom.storyOverlay.hidden = true;
  }

  showBanner(title, subtitle = '', tone = '') {
    window.clearTimeout(this.bannerTimer);
    this.dom.turnBanner.innerHTML = '';
    const strong = document.createElement('span');
    strong.textContent = title;
    this.dom.turnBanner.append(strong);
    if (subtitle) {
      const small = document.createElement('small');
      small.textContent = subtitle;
      this.dom.turnBanner.append(small);
    }
    this.dom.turnBanner.classList.toggle('enemy', tone === 'enemy');
    this.dom.turnBanner.classList.add('show');
    this.bannerTimer = window.setTimeout(() => {
      this.dom.turnBanner.classList.remove('show');
    }, 1700);
  }

  showToast(text, tone = '', duration = 2300) {
    window.clearTimeout(this.toastTimer);
    this.dom.toast.textContent = text;
    this.dom.toast.className = 'toast show';
    if (tone) this.dom.toast.classList.add(tone);
    this.toastTimer = window.setTimeout(() => {
      this.dom.toast.classList.remove('show');
    }, duration);
  }

  showResult(endState) {
    if (!endState) return;
    this.hideBriefing();
    this.hideUnitPopover();
    const victory = endState.outcome === 'victory';
    const stats = endState.stats;
    const playerShots = stats.playerShots ?? stats.shots;
    const playerHits = stats.playerHits ?? stats.hits;
    const accuracy =
      playerShots > 0 ? Math.round((playerHits / playerShots) * 100) : 0;
    this.dom.resultPanel.classList.toggle('failure', !victory);
    this.dom.resultClassification.textContent = victory
      ? 'AFTER ACTION REPORT // VICTORY'
      : 'AFTER ACTION REPORT // FAILURE';
    this.dom.resultOp.textContent = `${this.level.opCode} // ${this.level.codeName}`;
    this.dom.resultTitle.textContent = victory ? '任务完成' : '任务失败';
    this.dom.resultEnglish.textContent = victory ? 'MISSION ACCOMPLISHED' : 'MISSION FAILED';
    this.dom.resultReason.textContent = endState.reason;
    const resultStats = [
      ['ROUNDS', `${pad(endState.round)}`],
      ['HOSTILES KILLED', stats.kills],
      ['DAMAGE DEALT', stats.damageDealt],
      ['FRIENDLY SHOTS', playerShots],
      ['ACCURACY', `${accuracy}%`],
      ['UNITS LOST', stats.unitsLost],
      ...(this.level.devices?.length
        ? [['NODES', `${stats.devicesCaptured ?? 0} / ${this.level.devices.length}`]]
        : [['SPAWNS', stats.spawns]]),
      ['MARKS', stats.marks],
      ['ROUNDS FIRED', stats.roundsFired ?? 0],
      ['RELOADS', stats.reloads ?? 0],
      ['AIMED SHOTS', stats.aimedShots ?? 0],
      ['MORALE BREAKS', stats.moraleBreaks ?? 0],
    ];
    this.dom.resultGrid.innerHTML = resultStats
      .map(
        ([label, value]) =>
          `<div class="result-stat"><span>${label}</span><b>${value}</b></div>`,
      )
      .join('');

    const objectives = [
      {
        ok: victory,
        title: this.level.objectives.primary.title,
        detail:
          this.level.objectiveKind === 'eliminate'
            ? victory
              ? '全部敌方武装人员已清除。'
              : `仍有 ${this.battle?.getHostiles?.().filter((unit) => unit.alive).length ?? '多'} 个敌对信号。`
            : victory
              ? '信标广播已中断。'
              : '信标仍在向深空广播。',
      },
      {
        ok: endState.secondary,
        title: this.level.objectives.secondary.title,
        detail: this.level.devices?.length
          ? `${stats.devicesCaptured ?? 0} / ${this.level.devices.length} 个城市节点已接入。`
          : endState.secondary
            ? '四支小队无一损失。'
            : `损失 ${stats.unitsLost} 支小队。`,
      },
      {
        ok: victory,
        title: this.level.objectives.constraint.title,
        detail: victory
          ? `在第 ${endState.round} 回合完成。`
          : '城市封锁窗口已关闭。',
      },
    ];
    this.dom.resultObjectives.innerHTML = objectives
      .map(
        (objective) => `
        <div class="result-objective ${objective.ok ? 'ok' : 'fail'}">
          <span class="result-objective-icon">${icon(objective.ok ? 'check' : 'close')}</span>
          <div class="result-objective-copy">
            <strong>${esc(objective.title)}</strong>
            <span>${esc(objective.detail)}</span>
          </div>
          <span class="result-objective-state">${objective.ok ? 'SECURED' : 'FAILED'}</span>
        </div>`,
      )
      .join('');
    this.dom.resultOverlay.hidden = false;
    this.dom.resultPanel.scrollTop = 0;
  }

  hideResult() {
    this.dom.resultOverlay.hidden = true;
  }
}
