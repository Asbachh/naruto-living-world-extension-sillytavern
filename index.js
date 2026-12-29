// Small on purpose: this runs in every chat. The game itself (dist/game.js) is loaded once a Naruto chat is open.
import * as lore from '../../../world-info.js';

const ID = 'naruto_living_world';
const st = () => SillyTavern.getContext();
const kept = () => (st().extensionSettings[ID] ??= { on: true });

/** The Naruto card, also under another name, or a chat that has its header. */
function isNaruto() {
    const c = st(), who = c.groupId ? null : c.characters[c.characterId];
    if (!c.chatId) return false;
    if (who && (/naruto rpg/i.test(who.name) || /NARUTO MENU|Naruto — The Living World/.test(who.data?.first_mes ?? who.first_mes ?? ''))) return true;
    return c.chat.some(m => /^[ \t*_`]*LW_CURRENT[^\n]*\bNS-(?:ARC|HIST|SANDBOX|FILM)/m.test(m.mes ?? ''));
}

/** @type {Promise<import('./src/st/main').Game> | null} */
let game = null;
let isOpen = false;
async function look(switched) {
    const wanted = kept().on !== false && isNaruto();
    if (!wanted && !isOpen) return;
    try {
        game ??= import(new URL('./dist/game.js', import.meta.url).href).then(async m => (await m.loadPortraits(), m.create(st, lore.getWorldInfoSettings, kept, lore.charUpdatePrimaryWorld)));
        const g = await game;
        // Asked again: the player may have moved on while it loaded.
        const now = kept().on !== false && isNaruto();
        if (!now) g.close();
        else if (!isOpen) g.open();
        else if (switched) g.switched();
        isOpen = now;
    } catch (err) {
        game = null;
        console.error('[Naruto Living World] could not start', err);
        toastr.error('It could not start. The browser console says why.', 'Naruto Living World');
    }
}

globalThis.narutoLivingWorldInterceptor = async (chat, _size, _abort, type) => {
    if (kept().on !== false && isNaruto()) await look(false);
    if (isOpen) await (await game).intercept(chat, type);
};

function addPanel() {
    const panel = $(`<div class="inline-drawer" id="naruto_living_world_panel">
        <div class="inline-drawer-toggle inline-drawer-header"><b>Naruto Living World</b><div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div></div>
        <div class="inline-drawer-content">
            <label class="checkbox_label"><input type="checkbox"><span>On in Naruto chats</span></label>
            <div class="flex-container">
                <div class="menu_button menu_button_icon interactable" data-do="check" tabindex="0" role="button">Check settings</div>
                <div class="menu_button menu_button_icon interactable" data-do="restore" tabindex="0" role="button">Put old values back</div>
            </div>
            <small>Everything else is in the window itself, on its Saves tab. Portraits come with it. Your own go into a folder named naruto-portraits among your SillyTavern images.</small>
        </div></div>`);
    panel.find('input').prop('checked', kept().on !== false).on('input', function () {
        kept().on = $(this).prop('checked');
        st().saveSettingsDebounced();
        look(false);
    });
    panel.find('[data-do]').on('click', async function () {
        if (!isOpen) return void toastr.info('Open a chat with the Naruto card first.', 'Naruto Living World');
        const g = await game;
        if (this.dataset.do === 'check') g.checkSettings(true);
        else await g.restoreSettings();
    });
    $('#extensions_settings2').append(panel);
}

addPanel();
const { eventSource, eventTypes, messageFormatter } = st();
eventSource.on(eventTypes.CHAT_CHANGED, () => { look(true); });
// A card under another name shows itself with its first header.
eventSource.on(eventTypes.MESSAGE_RECEIVED, () => { if (!isOpen) look(false); });
// A save carries this extension's own block. The AI and the player don't need to see it.
messageFormatter?.addHook(mes => (mes.includes('<shinobi>') ? mes.replace(/\s*<shinobi>[\s\S]*?(?:<\/shinobi>|$)/gi, '') : mes), { stage: messageFormatter.stage.BEFORE_REGEX });
