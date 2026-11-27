// scripts/main.js

const MODULE_ID = "chi-tracker";

/**
 * D&D 5e хранит Ци (Ki) в system.resources.ki.
 * Используем .value — текущее количество.
 */
const CHI_PATH = "system.resources.ki.value";

/**
 * Панель отслеживания Ци.
 */
class ChiTrackerPanel extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "chi-tracker-panel",
    classes: ["chi-tracker-panel"],
    tag: "div",
    window: {
      frame: false,
      positioned: true
    },
    position: {
      width: 140,
      height: "auto"
    }
  };

  async _renderHTML(context, options) {
    const actor = this._getControlledActor();
    const chiValue = actor ? this._getChiValue(actor) : 0;

    const html = `
      <div class="chi-tracker-content">
        <label class="chi-label" title="Ki / Ци">Ци</label>
        <input
          type="number"
          class="chi-input"
          value="${chiValue}"
          min="0"
          step="1"
          ${!actor ? "disabled" : ""}
        />
      </div>
    `;

    return foundry.utils.parseHTML(html);
  }

  async _replaceHTML(result, content, options) {
    content.replaceWith(result);
    this.element = result;

    const input = this.element.querySelector(".chi-input");
    if (input) {
      input.addEventListener("change", (event) => this._onChiChange(event));
    }
  }

  _getControlledActor() {
    const token = canvas.tokens.controlled[0];
    if (token?.actor) return token.actor;

    const sheet = Object.values(ui.windows).find(
      (app) => app instanceof ActorSheet && app.actor
    );
    return sheet?.actor ?? null;
  }

  _getChiValue(actor) {
    const value = foundry.utils.getProperty(actor, CHI_PATH);
    return value !== undefined && value !== null ? Number(value) : 0;
  }

  async _onChiChange(event) {
    const actor = this._getControlledActor();
    if (!actor) return;

    const newValue = Number(event.target.value);
    if (Number.isNaN(newValue)) return;

    const current = foundry.utils.getProperty(actor, CHI_PATH);
    if (current === undefined || current === null) {
      ui.notifications.warn(
        "Chi Tracker: у этого персонажа нет ресурса «Ци» (Ki). Убедитесь, что у него есть класс монаха или добавлен ресурс ki."
      );
      event.target.value = 0;
      return;
    }

    await actor.update({ [CHI_PATH]: newValue });
  }
}

/**
 * Экземпляр панели (создаётся только если настройка включена).
 */
let panelInstance = null;

/**
 * Создаёт и показывает панель, если её ещё нет.
 */
function createPanel() {
  if (panelInstance) return;
  panelInstance = new ChiTrackerPanel();
  panelInstance.render(true);
  positionPanel(panelInstance);
}

/**
 * Закрывает и уничтожает панель, если она существует.
 */
function destroyPanel() {
  if (!panelInstance) return;
  panelInstance.close();
  panelInstance = null;
}

/**
 * Позиционирует панель слева от хотбара.
 */
function positionPanel(panel) {
  if (!panel.element) return;

  const hotbar = ui.hotbar;
  if (!hotbar?.element) return;

  const hotbarRect = hotbar.element.getBoundingClientRect();
  const panelRect = panel.element.getBoundingClientRect();

  const left = hotbarRect.left - panelRect.width - 10;
  const top = hotbarRect.top + hotbarRect.height / 2 - panelRect.height / 2;

  panel.setPosition({
    left: Math.max(left, 10),
    top: Math.max(top, 10)
  });
}

// ---------------------------------------------------------------------------
// Инициализация: регистрация клиентской настройки (по умолчанию выключена)
// ---------------------------------------------------------------------------
Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "enabled", {
    name: "Включить панель Ци",
    hint: "Показывает небольшую панель рядом с хотбаром для отслеживания и редактирования Ци (Ki) выбранного персонажа. Настройка индивидуальна для каждого игрока.",
    scope: "client",      // хранится локально у каждого пользователя
    config: true,         // отображается в меню настроек модулей
    type: Boolean,
    default: false,       // по умолчанию выключено у всех
    onChange: (value) => {
      // Реагируем на изменение настройки без перезагрузки
      if (value) {
        createPanel();
        // После создания нужно спозиционировать, когда хотбар будет доступен
        Hooks.once("renderHotbar", () => positionPanel(panelInstance));
      } else {
        destroyPanel();
      }
    }
  });
});

// ---------------------------------------------------------------------------
// Готовность: показываем панель только если пользователь её включил
// ---------------------------------------------------------------------------
Hooks.once("ready", () => {
  if (game.settings.get(MODULE_ID, "enabled")) {
    createPanel();
  }

  // Перепозиционируем при каждом рендере хотбара (если панель существует)
  Hooks.on("renderHotbar", () => {
    if (panelInstance) positionPanel(panelInstance);
  });
});