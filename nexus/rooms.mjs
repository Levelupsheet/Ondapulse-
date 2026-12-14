import { WebSocketServer } from 'ws'
import { randomUUID } from 'node:crypto'
import { create, tick, visible, heroes, dt } from './rules.mjs'
const origin = 'https://www.sheethole.net'
const send = (p, data) => {
  if (p.ws?.readyState === 1 && p.ws.bufferedAmount < 65000) p.ws.send(JSON.stringify(data))
}
const integer = (n, max) => Number.isInteger(n) && n >= 0 && n <= max
const coordinate = (v) =>
  v && Number.isFinite(v.x) && Number.isFinite(v.z) && Math.abs(v.x) <= 60 && Math.abs(v.z) <= 60
export function validInput(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return false
  for (let [k, v] of Object.entries(a)) {
    if (['aim', 'dest'].includes(k)) {
      if (v !== null && !coordinate(v)) return false
    } else if (['dx', 'dz'].includes(k)) {
      if (!Number.isFinite(v) || Math.abs(v) > 1) return false
    } else if (['stop', 'recall'].includes(k)) {
      if (typeof v !== 'boolean') return false
    } else if (!integer(v, { target: 100000, cast: 3, talent: 1, order: 5 }[k] ?? -1)) return false
  }
  return true
}
export function view(g, t) {
  const inSight = (p) => visible(g, t, p)
  const units = g.units
    .filter((u) => u.id < 4 || inSight(u))
    .map((u) => {
      if (u.team !== t && !inSight(u))
        return { id: u.id, team: u.team, kind: u.kind, pick: u.pick, hp: 0, hidden: true }
      const { id, kind, team, pick, x, z, hp, max, shield, walk, face, hit, attack, cast, stun } = u
      const data = {
        id,
        kind,
        team,
        pick,
        x: +x.toFixed(2),
        z: +z.toFixed(2),
        hp: Math.ceil(hp),
        max,
        shield: Math.ceil(shield),
        walk,
        face: +face.toFixed(2),
        hit,
        attack,
        cast,
        stun,
      }
      if (kind === 'hero') {
        const { kills, deaths, assists, damage, healing, captures } = u
        Object.assign(data, {
          castSlot: u.castSlot,
          armor: u.armor,
          safe: u.safe,
          kills,
          deaths,
          assists,
          damage,
          healing,
          captures,
        })
        if (team === t)
          Object.assign(data, {
            focus: u.focus,
            choices: u.choices,
            cd: u.cd,
            back: u.back,
            recall: u.recall,
            dest: u.dest,
          })
      }
      return data
    })
  return {
    units,
    time: g.time,
    winner: g.winner,
    xp: g.xp,
    reactor: g.reactor,
    fields: g.fields.filter(inSight).map(({ x, z, r, team, k }) => ({ x, z, r, team, k })),
    shots: g.shots
      .filter(inSight)
      .map(({ x, z, team, vx, vz, pick }) => ({ x, z, team, vx, vz, pick })),
    events: g.events.filter((e) => e.t === t || (inSight(e) && inSight({ x: e.X, z: e.Z }))),
    command: g.commands[t],
  }
}
export function attach(server, { identify, persist, report, wait = 15000, limit = 3 }) {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 768, perMessageDeflate: false })
  const people = new Map(),
    waiting = new Set(),
    rooms = new Set(),
    offers = new Set()
  let pending = 0
  function begin(p) {
    const r = p.room
    send(p, {
      start: true,
      me: p.slot,
      players: r.members.map((a, i) => a?.user.name || heroes[r.g.units[i].pick].name + ' AI'),
      picks: r.g.units.slice(0, 4).map((u) => u.pick),
    })
  }
  function cancel(o) {
    offers.delete(o)
    for (let p of o.members) {
      p.offer = null
      send(p, { notice: 'Match declined or expired' })
    }
  }
  function launch(o) {
    offers.delete(o)
    let members = [null, null, null, null],
      order =
        o.members[0].mode === 'coop' || (o.members[0].party && o.members[0].mode !== 'private')
          ? [0, 1, 2, 3]
          : [0, 2, 1, 3]
    o.members.forEach((p, i) => (members[order[i]] = p))
    let picks = members.map((p, i) => p?.pick ?? [0, 3, 1, 5][i])
    let r = { id: randomUUID(), members, g: create(picks), mode: o.members[0].mode }
    rooms.add(r)
    members.forEach((p, i) => {
      if (!p) return
      Object.assign(p, {
        slot: i,
        room: r,
        offer: null,
        seq: -1,
        input: null,
        activity: 0,
        activeTicks: 0,
        last: Date.now(),
      })
      begin(p)
    })
  }
  server.on('upgrade', async (req, socket, head) => {
    if (
      req.url !== '/nexus-api/live' ||
      req.headers.origin !== origin ||
      people.size >= 36 ||
      pending >= 6
    )
      return socket.destroy()
    pending++
    try {
      const user = await identify(req)
      if (!user || socket.destroyed || people.get(user.id)?.ws) return socket.destroy()
      sockets.handleUpgrade(req, socket, head, (ws) => {
        let p = people.get(user.id) || { user }
        p.user = user
        people.set(user.id, p)
        Object.assign(p, {
          ws,
          user,
          seq: -1,
          input: null,
          connected: Date.now(),
          last: Date.now(),
        })
        if (p.room) begin(p)
        let rate = 0,
          epoch = Date.now()
        ws.on('error', () => ws.terminate())
        ws.on('close', () => {
          if (p.ws !== ws) return
          p.ws = null
          p.input = null
          waiting.delete(p)
          if (p.offer) cancel(p.offer)
          if (!p.room) people.delete(user.id)
        })
        ws.on('message', (data) => {
          if (p.ws !== ws) return
          let now = Date.now()
          if (now - epoch >= 1000) {
            rate = 0
            epoch = now
          }
          if (++rate > 45) return ws.close(1008)
          try {
            let a = JSON.parse(data)
            if (a.join && !p.room && !p.offer && !waiting.has(p)) {
              if (
                !['coop', 'casual', 'private'].includes(a.join) ||
                !integer(a.pick, 7) ||
                typeof a.party !== 'string' ||
                !/^([A-Z0-9]{6,12})?$/.test(a.party) ||
                (a.join === 'private' && !a.party)
              )
                return ws.close(1008)
              Object.assign(p, { since: now, mode: a.join, party: a.party, pick: a.pick })
              waiting.add(p)
              send(p, { queued: true })
            } else if (p.offer && a.answer === false) cancel(p.offer)
            else if (p.offer && a.answer === true) {
              p.offer.accepted.add(p)
              if (p.offer.members.every((v) => p.offer.accepted.has(v))) launch(p.offer)
            } else if (p.room && a.report != null && integer(a.report, 3) && !p.reported) {
              let other = p.room.members[a.report]
              if (other && other !== p) {
                p.reported = true
                Promise.resolve(report(p.room.id, p.user.id, other.user.id)).catch(() =>
                  console.error('Report failed'),
                )
              }
            } else if (
              p.room &&
              Number.isSafeInteger(a.seq) &&
              a.seq > p.seq &&
              validInput(a.input) &&
              Number.isFinite(a.stamp)
            ) {
              p.seq = a.seq
              // Preserve one-shot commands when multiple client frames arrive in a server tick.
              p.input = { ...p.input, ...a.input }
              if (a.input.stop) {
                p.input.dx = 0
                p.input.dz = 0
              }
              if (a.input.dest) delete p.input.target
              if (a.input.target != null) delete p.input.dest
              p.last = now
              p.stamp = a.stamp
              if (a.input.dx || a.input.dz || a.input.dest || a.input.cast != null) p.activity++
            }
          } catch {
            ws.close(1008)
          }
        })
      })
    } catch {
      socket.destroy()
    } finally {
      pending--
    }
  })
  function update() {
    let now = Date.now()
    for (let p of people.values())
      if (
        p.ws &&
        (now >= p.user.expires ||
          now - p.connected > 1200000 ||
          (!p.room && now - p.connected > 120000))
      )
        p.ws.terminate()
    for (let o of offers) if (now > o.expiry) cancel(o)
    for (let p of waiting) {
      if (rooms.size + offers.size >= limit) break
      let n = p.mode === 'coop' || (p.party && p.mode === 'casual') ? 2 : 4
      let members = [...waiting].filter((q) => q.mode === p.mode && q.party === p.party).slice(0, n)
      if (
        members.length < n &&
        (now - p.since < wait || (p.party && members.length < 2) || p.mode === 'coop')
      )
        continue
      let o = { members, accepted: new Set(), expiry: now + 20000 }
      offers.add(o)
      for (let q of members) {
        waiting.delete(q)
        q.offer = o
        send(q, { offer: members.map((v) => v.user.name), bots: 4 - members.length })
      }
    }
    for (let r of rooms) {
      let inputs = r.members.map((p) => {
        if (!p?.ws || now - p.last > 1800) return
        p.activeTicks++
        let a = p.input || {}
        p.input = null
        return a
      })
      tick(r.g, inputs)
      const draw = r.g.winner < 0 && r.g.time >= 1080
      const final = draw || r.g.winner >= 0
      for (let t of [0, 1]) {
        let members = r.members.slice(t * 2, t * 2 + 2).filter((p) => p?.ws)
        if (!members.length || (!final && r.g.tick % 2)) continue
        let state = view(r.g, t)
        if (final) state.units = r.g.units.slice(0, 4)
        if (draw) state.draw = true
        for (let p of members) send(p, { state, stamp: p.stamp })
      }
      if (r.members.some((p) => p?.ws)) r.empty = null
      else r.empty ??= now
      if (final || (r.empty && now - r.empty > 30000)) {
        rooms.delete(r)
        if (final && !draw && r.mode !== 'private')
          persist(
            r.id,
            r.mode,
            r.g,
            r.members.map((p) =>
              p?.ws && now - p.last < 1500 && p.activity >= 25 && p.activeTicks >= r.g.tick * 0.6
                ? p.user.id
                : null,
            ),
          ).catch(() => console.error('Settlement failed', r.id))
        for (let p of r.members)
          if (p) {
            people.delete(p.user.id)
            p.room = null
            p.ws?.close(1000)
          }
      }
    }
  }
  const timer = setInterval(update, dt * 1000)
  return {
    rooms,
    waiting,
    offers,
    close() {
      clearInterval(timer)
      for (let p of people.values()) p.ws?.terminate()
      sockets.close()
    },
  }
}
