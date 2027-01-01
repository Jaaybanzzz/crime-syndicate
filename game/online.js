// Factions of real players: the pages Faction, Chat and Turf war. Everything is decided on the server (../server); this only shows it.
// Without a server the pages say that they open later, as they always did. Names and messages come from strangers, so they only ever go in as text.
const SERVER = location.port && ['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://localhost:8107' : '';   // empty: no public server yet. The store app also runs on localhost, without a port
const KEY = 'crime-syndicate-online';
const LATER = {
  faction: 'This opens when real players can join. You will form a faction or join one.',
  chat: 'This opens when real players can join. You will talk to the members of your faction here. Nobody is in here now.',
  war: 'This opens when real players can join. Factions will fight over blocks of the city. Every member’s strength counts, and dice decide the result. There are no live battles.',
};

// ui: power() of this player, page() that is open, ask(), say(), popup(), draw(), time(ms)
export function createOnline(ui) {
  const $ = (id) => document.getElementById(id);
  const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  let state = 'off', data = null, skew = 0, asked = 0, sent = 0, got = 0;   // state: off (no server), new (no name yet), on
  const now = () => Date.now() + skew;

  async function send(what, more = {}) {
    if (!SERVER) return false;
    const turn = ++sent, token = localStorage.getItem(KEY);
    asked = Date.now();
    let r;
    try { r = await (await fetch(SERVER, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ do: what, token, power: ui.power(), ...more }), signal: AbortSignal.timeout(5000) })).json(); }
    catch { state = 'off'; if (what !== 'state') ui.say('The server does not answer. Try again in a moment.'); ui.draw(); return false; }
    if (r.token) try { localStorage.setItem(KEY, r.token); } catch { ui.say('This browser is not letting the game save.'); }
    if (r.unknown) { state = 'new'; data = null; }
    else if (r.error) ui.say(r.error);
    else if (turn > got) { got = turn; const was = data; data = r; state = 'on'; skew = r.now - Date.now(); if (was) warsOver(was); }   // an answer that was overtaken is old news
    ui.draw();
    return !r.error;
  }
  function warsOver(was) {
    for (const b of data.blocks) {
      if (b.war || !was.blocks.find((x) => x.id === b.id)?.war?.ours) continue;
      ui.popup({ title: `${b.mine ? 'Won' : 'Lost'}: ${b.name}`, text: data.chat.findLast((c) => !c.from && c.text.includes(b.name))?.text ?? 'The war is over.', sound: b.mine ? 'win' : 'lose' });
    }
  }
  setInterval(() => {
    if (document.hidden) return;
    const open = ui.page() in LATER, wait = state === 'off' ? 15000 : open ? 3000 : 60000;   // being seen once a minute is enough to count in a war
    if ((open || data?.me.faction) && Date.now() - asked >= wait) send('state');
  }, 1000);
  if (localStorage.getItem(KEY)) setTimeout(send, 0, 'state');   // after main.js has loaded the save

  function line(left, title, small, right, button) {
    const row = document.createElement('div'), words = document.createElement('span'), b = document.createElement('b'), s = document.createElement('small'), n = document.createElement('span'), em = document.createElement('em');
    row.className = 'row'; n.className = 'n'; n.textContent = left; b.textContent = title; s.textContent = small; em.textContent = right;
    words.append(b, s); row.append(n, words, em);
    if (button) { const el = document.createElement('button'); el.type = 'button'; el.textContent = button[0]; el.onclick = button[1]; row.append(el); }
    return row;
  }
  const shown = {};
  function list(id, from, rows) {   // only when something changed, so a button never goes away under a finger
    const key = JSON.stringify(from);
    if (shown[id] !== (shown[id] = key)) $(id).replaceChildren(...rows());
  }
  const known = () => !!localStorage.getItem(KEY);
  const later = (page) => (known() ? 'The server does not answer right now. Your name and your faction are kept there.' : LATER[page]);
  const mine = () => state === 'on' && data.factions.find((f) => f.id === data.me.faction);

  $('factionForm').onsubmit = async (e) => {
    e.preventDefault();
    const name = $('factionName').value;
    if (await send(state === 'on' ? 'create' : 'hello', { name })) $('factionName').value = '';
  };
  $('chatForm').onsubmit = async (e) => { e.preventDefault(); if (await send('say', { text: $('message').value })) $('message').value = ''; };
  $('leave').onclick = () => ui.ask({ title: 'Leave your faction?', yes: 'Leave', text: () => `You leave ${mine()?.name ?? 'it'}. Its blocks stay with the others. If you are the last one, the faction is gone.`, run: () => { send('leave'); } });

  return {
    known,
    faction() {
      const on = state === 'on', f = mine();
      put($('factionText'), state === 'off' ? later('faction') : !on ? 'Form a faction with real players. They see your name, your power and what you write in the chat.' : f ? `You are ${data.me.name} of ${f.name}.` : `You are ${data.me.name}. Start a faction, or join one below.`);
      $('factionForm').hidden = state === 'off' || !!f;
      $('factionName').disabled = false;
      put($('factionLabel'), on ? 'Name of your faction' : 'Your name');
      put($('factionGo'), on ? 'Start a faction' : 'Go online');
      for (const id of ['membersHead', 'members', 'leave']) $(id).hidden = !f;
      $('factionsHead').hidden = $('factions').hidden = !on;
      if (f) list('members', data.members, () => data.members.map((m, i) => line(i + 1, m.name, m.name === data.me.name ? 'You' : '', String(m.power))));
      if (on) list('factions', [data.factions, data.me.faction], () => (data.factions.length ? data.factions.map((x, i) => {
        const row = line(i + 1, x.name, `${x.members} member${x.members === 1 ? '' : 's'}, ${x.power} power, ${x.blocks} block${x.blocks === 1 ? '' : 's'}`, '', !f && ['Join', () => ui.ask({ title: `Join ${x.name}?`, yes: 'Join', text: () => 'Its members can see your name, your power and what you write in the chat.', run: () => { send('join', { faction: x.id }); } })]);
        row.classList.toggle('you', x.id === f?.id);
        return row;
      }) : [line('', 'No factions yet', 'Yours can be the first.', '')]));
    },
    chat() {
      const f = mine();
      put($('chatText'), state === 'off' ? later('chat') : f ? `Only members of ${f.name} read this.` : 'Join a faction first. Then you can talk to its members here.');
      $('talk').hidden = $('chatForm').hidden = !f;
      $('message').disabled = false;
      if (!f) return;
      const box = $('pages');
      if (shown.talk !== JSON.stringify(data.chat)) {
        list('talk', data.chat, () => data.chat.map((c) => {
          const p = document.createElement('p'), who = document.createElement('b'), when = document.createElement('small');
          who.textContent = c.from ? c.from + ' ' : ''; when.textContent = new Date(c.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
          p.classList.toggle('told', !c.from); p.append(who, c.text, when);
          return p;
        }));
        box.scrollTop = box.scrollHeight;
      }
    },
    war() {
      const f = mine();
      put($('warText'), state === 'off' ? later('war') : `Factions fight over blocks of the city. Every member who opens the game during a war counts with their power, and dice decide the rest.${f ? '' : ' Join a faction first to take part.'}`);
      $('blocks').hidden = state !== 'on';
      if (state !== 'on') return;
      // the time left is written apart from the list, which is only built again when something changed
      const open = data.blocks.map((b) => !!f && !b.mine && !b.war && b.safe <= now() && !data.blocks.some((x) => x.war?.by === f.name));
      list('blocks', [data.blocks, open], () => data.blocks.map((b, i) => {
        const row = line('', b.name, '', '', open[i] && ['Attack', () => ui.ask({ title: `Fight for ${b.name}?`, yes: 'Declare war', text: () => `${b.owner ? `It belongs to ${b.owner}.` : 'Nobody holds it.'} Members of both sides who open the game before the war ends count. Your faction can start one war at a time.`, run: () => { send('declare', { block: b.id }); } })]);
        row.classList.toggle('you', b.mine);
        return row;
      }));
      data.blocks.forEach((b, i) => put($('blocks').children[i].querySelector('small'), `${b.mine ? 'Yours' : b.owner ? `Held by ${b.owner}` : 'Free'}.${b.war ? ` ${b.war.by} ${b.owner ? 'attacks' : 'moves in'}: ${ui.time(b.war.ends - now())} left.` : b.safe > now() ? ` Quiet for ${ui.time(b.safe - now())}.` : ''}`));
    },
  };
}
