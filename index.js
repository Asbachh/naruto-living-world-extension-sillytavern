// Small on purpose: this runs in every chat. The game itself (dist/game.js) is loaded once a Naruto chat is open.
import * as lore from '../../../world-info.js';
import * as personas from '../../../personas.js';

const ID = 'naruto_living_world'; // since version 0.1: settings hang on it
// The same signs as in src/shared/parse.ts: the card's name, or what only its chats hold. A test keeps the two alike.
const NAME = /\bnaruto\b.*\bliving world\b/i, TEXT = /NARUTO_CAMPAIGN_SAVE|Naruto_(?:Start_|Character_Creator|Historical_Bridge)|LW_CURRENT[^\r\n]*\bNS-[A-Z]/i;
const st = () => SillyTavern.getContext();
const kept = () => (st().extensionSettings[ID] ??= { on: true });

/** The Naruto card, also under another name, or a chat that came from it. Any other bot is left alone, even one that prints the same header. */
function isNaruto() {
    const c = st(), who = c.groupId ? null : c.characters[c.characterId], card = who?.data ?? who;
    if (!c.chatId) return false;
    if (who && (NAME.test(who.name) || [card.first_mes, ...(card.alternate_greetings ?? [])].some(t => TEXT.test(t ?? '')))) return true;
    return c.chat.some(m => TEXT.test(m.mes ?? ''));
}

/** @type {Promise<import('./src/st/main').Game> | null} */
let game = null;
let isOpen = false;
async function look(switched) {
    const wanted = kept().on !== false && isNaruto();
    if (!wanted && !isOpen) return;
    try {
        game ??= import(new URL('./dist/game.js', import.meta.url).href).then(m => m.create({ st, kept, lore: lore.getWorldInfoSettings, attach: lore.charUpdatePrimaryWorld, persona: () => personas.user_avatar ?? '' }));
        const g = await game;
        // Asked again: the player may have moved on while it loaded.
        const now = kept().on !== false && isNaruto();
        if (!now) g.close();
        else if (!isOpen) g.open();
        else if (switched) g.switched();
        isOpen = now;
    } catch (err) {
        game = null;
        console.error('[Shinobi Chronicle] could not start', err);
        toastr.error('It could not start. The browser console says why.', 'Shinobi Chronicle');
    }
}

globalThis.narutoLivingWorldInterceptor = async (chat, _size, _abort, type) => {
    if (kept().on !== false && isNaruto()) await look(false);
    if (isOpen) await (await game).intercept(chat, type);
};

function addPanel() {
    const panel = $(`<div class="inline-drawer" id="naruto_living_world_panel">
        <div class="inline-drawer-toggle inline-drawer-header"><b>Shinobi Chronicle</b><div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div></div>
        <div class="inline-drawer-content">
            <label class="checkbox_label"><input type="checkbox"><span>On in Naruto chats</span></label>
            <div class="flex-container">
                <div class="menu_button menu_button_icon interactable" data-do="check" tabindex="0" role="button">Check settings</div>
                <div class="menu_button menu_button_icon interactable" data-do="restore" tabindex="0" role="button">Put old values back</div>
            </div>
            <small>Everything else is in the window itself, on its Settings tab. Portraits come with it. Your own go into a folder named naruto-portraits among your SillyTavern images.</small>
        </div></div>`);
    panel.find('input').prop('checked', kept().on !== false).on('input', function () {
        kept().on = $(this).prop('checked');
        st().saveSettingsDebounced();
        look(false);
    });
    panel.find('[data-do]').on('click', async function () {
        if (!isOpen) return void toastr.info('Open a chat with the Naruto card first.', 'Shinobi Chronicle');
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
