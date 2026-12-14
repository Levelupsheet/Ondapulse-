const service = 'https://onda.sheethole.net/nexus-api/'
let socket = null,
  latency = 0,
  seq = 0,
  ticket = null,
  retries = 0,
  lastPing = 0
const offer = $('offer')
function banner(s, buttons = []) {
  offer.hidden = false
  offer.textContent = s
  for (let [name, fn] of buttons) {
    let b = document.createElement('button')
    b.textContent = name
    b.onclick = fn
    offer.append(b)
  }
}
async function api(path) {
  if (location.origin !== 'https://www.sheethole.net') throw Error()
  let r = await fetch(service + path, { credentials: 'include', signal: AbortSignal.timeout(4500) })
  if (!r.ok) throw Error()
  return r.json()
}
// Keep the portal identity distinct from room eligibility and service availability.
let portalIdentity=null
async function refresh(){
 if(location.origin!=='https://www.sheethole.net')return
 try{
  account=await api('me')
  portalIdentity=null
 }catch{
  account=null
  try{
   const r=await fetch('https://onda.sheethole.net/api/auth/sheet/status',{credentials:'include',cache:'no-store',signal:AbortSignal.timeout(5000)})
   const id=r.ok?await r.json():null
   portalIdentity=id?.signedIn?id:null
  }catch{portalIdentity=null}
 }
 const label=menu.querySelector('header nav button')
 if(label)label.textContent=identityLabel()||'Profile'
}
function identityLabel(){
 return account?.name||(portalIdentity?(portalIdentity.displayName||'Pilot')+' · Online unavailable':null)
}
for(const type of ['dblclick','contextmenu','selectstart'])window.addEventListener(type,e=>{
 if(!e.target.closest?.('input,textarea,[contenteditable]'))e.preventDefault()
},{capture:true})
async function leaders() {
  let list = []
  try {
    list = await api('board')
  } catch {}
  actions = []
  modal(
    'Leaderboard',
    list
      .map((v) => '<section>' + escapeText(v.name) + ' <strong>' + v.wins + ' wins</strong></section>')
      .join('') +
      '<p>' +
      (list.length ? 'Verified casual wins' : 'No online results available') +
      '</p>' +
      button('Back', profile),
  )
}
function leave() {
  ticket = null
  offer.hidden = true
  if (socket) {
    socket.onclose = null
    socket.close()
    socket = null
  }
}
function queueMatch() {
  leave()
  if (!account) {
    profile()
    return
  }
  if ((mode === 4 || party) && party.length < 6) {
    partyMenu()
    return
  }
  ticket = { join: ['', '', 'coop', 'casual', 'private'][mode], party, pick }
  retries = 0
  connect()
}
function connect() {
  let ws = (socket = new WebSocket(service.replace('https:', 'wss:') + 'live'))
  banner('Connecting… ', [['Cancel', leave]])
  ws.onopen = () => {
    if (!online) ws.send(JSON.stringify(ticket))
  }
  ws.onmessage = (e) => {
    if (ws !== socket) return
    let a = JSON.parse(e.data)
    if (a.queued) banner('In queue · ' + (party || 'Solo') + ' ', [['Cancel', leave]])
    if (a.notice) banner(a.notice + ' ', [['Close', leave]])
    if (a.offer) {
      sound('ready')
      banner(a.offer.join(' · ') + ' + ' + a.bots + ' AI. Accept to replace local match. ', [
        [
          'Accept',
          () => {
            ws.send('{"answer":true}')
            banner('Waiting for players…')
          },
        ],
        ['Decline', leave],
      ])
    }
    if (a.start) {
      online = true
      me = a.me
      roster = a.players
      game = create(a.picks)
      offer.hidden = true
      launch()
      seq = 0
      retries = 0
    }
    if (a.state && online) {
      if (a.stamp) latency = Math.round(performance.now() - a.stamp)
      Object.assign(game, a.state)
      if (game.command && game.command.end > lastPing && !muted) {
        lastPing = game.command.end
        say(orders[game.command.n])
      }
      if (game.draw || game.winner >= 0) {
        finish()
        leave()
        setTimeout(refresh, 800)
      }
    }
  }
  ws.onclose = () => {
    if (ws !== socket) return
    if (online && retries++ < 5) {
      banner('Reconnecting…')
      setTimeout(() => {
        if (ws === socket) connect()
      }, 1300)
    } else {
      if (online) {
        online = false
        home()
      }
      banner('Connection closed ', [['Dismiss', leave]])
    }
  }
}
function sendInput(input) {
  if (socket?.readyState === 1 && socket.bufferedAmount < 2048)
    socket.send(JSON.stringify({ input, seq: ++seq, stamp: performance.now() }))
}
