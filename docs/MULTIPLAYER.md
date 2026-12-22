# Walking together: what has been tested, what it costs, and what 500 people would need

Target, as the owner set it: **about 500 people on the site at once, in many small rooms**
(at most 8 per room), not 500 in one room.

## What has been checked, and how

| Check | How | Result |
|---|---|---|
| Protocol rules (version, shape, size, finite numbers, ranges, rate, hello within 5 s, lock, full, kick, host leaving, timers) | `node tools/netsim.mjs`: `js/core/net.js` in Node with a stand-in for PeerJS, 8 peers, 20 % loss, 80 ms delay | 18/18 |
| Real browsers, real WebRTC, the public PeerJS broker | `node tools/check.mjs party`: 3 game pages + 1 light page, **all on one machine** | 14/14: walk, wave, fire, a third joins, 4 broken messages dropped, lock refuses a fourth, kick, host leaves → "phòng đã đóng" |
| Two different networks (home Wi-Fi ↔ mobile data, two homes) | not done | — |
| Many rooms at once | not done (see the staging plan below) | — |

Two peers on one machine connect over the loopback network; that proves the code and the
protocol, **not** that two homes or a phone on mobile data will connect.

## What one room costs (estimate, worked from the protocol)

- A position message: about **57 bytes** of application data (measured on the wire stand-in).
  Each WebRTC data-channel message also carries SCTP (≈28 B), DTLS (≈29 B with the AEAD tag) and
  UDP/IP (28 B IPv4, 48 B IPv6) headers: **≈140–160 bytes per message**, plus SCTP acknowledgements
  going the other way (≈60–80 B for every one or two packets). Rounded: **≈200 B per message**.
  The position channel is unreliable (no resend), so loss does not add retries.
- Rate: 10 positions a second per person; the host adds the sky every 2 s (day, mood and the weather's kind, `wx`, one of five words: a few bytes more); waves and fire are rare.
- In a full room of 8 (a host and 7 guests), with ≈200 B a message:

| Who | Sends | Receives |
|---|---|---|
| a guest | 10 msg/s ≈ **2 kB/s (16 kbit/s)** | 7 × 10 msg/s ≈ **14 kB/s (110 kbit/s)** |
| the host | 7 guests × 7 positions × 10/s = 490 msg/s ≈ **98 kB/s (0.8 Mbit/s)** | 70 msg/s ≈ 14 kB/s (110 kbit/s) |

The host's upload grows with the square of the room's size (it relays everyone to everyone). It
fits an ordinary home line; on a weak mobile uplink a room of 8 may stutter. Rooms of 4–5 cost the
host a quarter to a third of that.

## What 500 people at once would need

The rooms themselves cost no server bandwidth (browsers talk to each other). What is shared:

1. **The PeerJS broker** (introductions only). The public `0.peerjs.com` is free, shared by
   everyone, without any promise of capacity; it is fine for trying things, not for 500 people.
   For that: run our own PeerServer (the `peer` npm package, a small Node service; one small VPS
   holds thousands of idle websocket connections) and point `new Peer({ host, port, path })` at it.
2. **TURN**, for the networks where two browsers cannot reach each other directly (symmetric NAT,
   some mobile carriers and office networks). Without it some visitors will simply not connect; how
   many depends on where they are (published figures range from a few percent to about a fifth).
   With it, those pairs are relayed: a relayed guest ≈ 130 kbit/s, a relayed host ≈ 1 Mbit/s.
   If 15 % of 500 people were relayed all day: ≈10 Mbit/s, ≈3 TB a month at full use; a self-run
   coturn on a VPS with that traffic allowance, or a paid TURN service billed per GB. **Not set up;
   nothing here promises that every network connects.**
3. **Supabase** (the save copies, not the rooms). Uploads are now at least a minute apart per
   visitor (plus one when the page is hidden or closed): 500 visitors ≈ 8 writes a second at most,
   each a few kB. The free tier's limits should be checked against that before inviting many people.

## Trying two different networks (the owner's step)

1. Serve the site where both people can reach it (the deployed site, or a temporary tunnel).
2. Person A: "Đi cùng bạn" → "Mở phòng mới", send the 6-letter code over a chat app.
3. Person B on **another network** (e.g. a phone on mobile data, Wi-Fi off): "Vào phòng".
4. Note: did it connect? how long did it take? does B see A walk? does a wave arrive?
5. A closes the tab: B should say "phòng đã đóng" within about 10 s.
6. Swap roles (B hosts). If one direction never connects, that pair needs TURN.

## A load test on staging (not on the public broker, not on the production project)

- A PeerServer of our own on a test machine, and headless browsers (or `tools/netsim.mjs`-style
  Node peers with a WebRTC library) opening 60–70 rooms of 8.
- Measure: broker CPU and memory, time to connect, messages per second per host, dropped messages.
- Never point such a test at `0.peerjs.com` or at the production Supabase project.
