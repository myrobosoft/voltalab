    /* ----- شبکه‌ی مجازی: WiFi ، HTTP ، MQTT ، صف FreeRTOS ، ساعت DS3231 ----- */
    const netOf = () => me.sim && me.sim.net;
    const wifi = { ssid: null, pass: '', t0: 0 };
    const wifiState = () => {
      if (!wifi.ssid || !netOf()) return 6; const net = netOf().cfg.networks.find(x => x.ssid === wifi.ssid);
      if (!net) return me.now - wifi.t0 > 2 ? 1 : 0; if ((net.password || '') !== (wifi.pass || '')) return me.now - wifi.t0 > 3 ? 4 : 0; return me.now - wifi.t0 >= 1.2 ? 3 : 0;
    };
    const myIdx = () => Math.max(0, me.sim ? me.sim.mcus.indexOf(me) : 0);
    const WiFiObj = {
      mode() { }, setAutoReconnect() { }, persistent() { }, setHostname() { }, softAP() { return true; }, config() { return true; },
      begin(ssid, pass) { wifi.ssid = ssid; wifi.pass = pass || ''; wifi.t0 = me.now; if (me.sim) me.sim.netLog(me.c.name, 'WiFi.begin("' + ssid + '")'); return wifiState(); },
      status() { return wifiState(); }, isConnected() { return wifiState() === 3; }, reconnect() { wifi.t0 = me.now; }, disconnect() { wifi.ssid = null; },
      localIP() { return '192.168.1.' + (100 + myIdx()); }, gatewayIP() { return '192.168.1.1'; }, subnetMask() { return '255.255.255.0'; }, dnsIP() { return '8.8.8.8'; }, RSSI() { return -52; }, SSID() { return wifi.ssid || ''; }, macAddress() { return 'AA:BB:CC:DD:EE:0' + myIdx(); },
      *waitForConnectResult() { while (wifiState() === 0) yield* me.wait(.01); return wifiState(); }
    };
    const parseUrl = u => { const m2 = String(u).match(/^(https?):\/\/([^\/:]+)(?::(\d+))?(\/[^?#]*)?(?:\?([^#]*))?/i); return m2 ? { host: m2[2].toLowerCase(), path: m2[4] || '/', query: m2[5] || '' } : null; };
    const netHttp = (n, url, method, body) => {
      const u = parseUrl(url); if (!u) return { code: -1, body: '' };
      const cfgH = n.cfg.http || {}; let hit = cfgH[u.host + u.path]; if (hit === undefined) hit = cfgH[url]; if (hit === undefined && /sim\.local$/.test(u.host)) hit = cfgH[u.path];
      if (hit !== undefined) { if (hit && typeof hit === 'object' && 'body' in hit) return { code: hit.code || 200, body: typeof hit.body === 'string' ? hit.body : JSON.stringify(hit.body) }; return { code: 200, body: typeof hit === 'string' ? hit : JSON.stringify(hit) }; }
      const known = /(^|\.)(sim\.local|example\.com|httpbin\.org|worldtimeapi\.org|ip-api\.com|api\.open-meteo\.com|api\.thingspeak\.com)$/.test(u.host); if (!known) return { code: -1, body: '' };
      const t = Math.floor(me.sim.t), q = {}; u.query.split('&').filter(Boolean).forEach(kv => { const [k, v] = kv.split('='); q[decodeURIComponent(k)] = decodeURIComponent(v || ''); });
      const j = o => ({ code: 200, body: JSON.stringify(o) });
      if (u.path === '/time' || u.path.startsWith('/api/timezone') || u.path === '/api/ip') return j({ unixtime: 1767268800 + t, datetime: new Date((1767268800 + t) * 1000).toISOString(), timezone: 'UTC' });
      if (u.path === '/random') return j({ value: Math.round(me.rnd() * 1000) / 10 }); if (u.path === '/echo') return j(q); if (u.path === '/status') return j({ ok: true, uptime: t });
      if (u.path === '/get') return j({ args: q, url }); if (u.path === '/post' || u.path === '/anything') return j({ method, data: body, args: q });
      if (u.path === '/json') return j({ status: 'success', country: 'Iran', city: 'Tehran', lat: 35.69, lon: 51.39, timezone: 'Asia/Tehran' });
      if (u.path.startsWith('/v1/forecast')) return j({ latitude: 35.7, longitude: 51.4, current_weather: { temperature: 21.5, windspeed: 9.1, weathercode: 1 } });
      if (u.path === '/update') return { code: 200, body: String(1 + Math.floor(t / 15)) };
      return { code: 404, body: 'Not Found' };
    };
    class HTTPClient {
      constructor() { this.url = ''; this.resp = ''; this.code = 0; this.hdr = {}; }
      begin(a, b2) { this.url = typeof b2 === 'string' ? b2 : a; return true; } addHeader(k, v) { this.hdr[k] = v; } setTimeout() { } setReuse() { } setUserAgent() { } setAuthorization() { } end() { } getSize() { return this.resp.length; } getString() { return this.resp; } errorToString(c) { return c < 0 ? 'connection refused' : 'HTTP ' + c; } getStream() { return { available: () => 0 }; }
      *_req(method, body) { const n = netOf(); if (wifiState() !== 3 || !n) { this.code = -1; return -1; } yield* me.wait(n.cfg.latency); const r = netHttp(n, this.url, method, body); this.resp = r.body; this.code = r.code; me.sim.netLog(me.c.name, method + ' ' + this.url + ' → ' + r.code + ' (' + r.body.length + ' B)'); return r.code; }
      *GET() { return yield* this._req('GET', ''); } *POST(b2) { return yield* this._req('POST', typeof b2 === 'string' ? b2 : String(b2)); } *PUT(b2) { return yield* this._req('PUT', String(b2)); } *sendRequest(m2, b2) { return yield* this._req(m2, String(b2 || '')); }
    }
    class WiFiClient { connect() { return wifiState() === 3; } connected() { return wifiState() === 3; } stop() { } print() { } println() { } write() { return 0; } available() { return 0; } read() { return -1; } flush() { } setInsecure() { } setCACert() { } setTimeout() { } }
    class PubSubClient {
      constructor() { this.host = ''; this.port = 1883; this.cb = null; this.ok = false; this.subs = []; this.inbox = []; this.st = -1; }
      setServer(h2, p2) { this.host = String(h2); this.port = p2 || 1883; return this; } setCallback(cb) { this.cb = cb; return this; } setBufferSize() { return true; } setKeepAlive() { return this; } setSocketTimeout() { return this; }
      connect(id) {
        const n = netOf(); if (wifiState() !== 3 || !n) { this.st = -2; return false; } if (!n.cfg.brokers.includes(this.host)) { this.st = -2; me.sim.netLog(me.c.name, 'MQTT connect ' + this.host + ' ✗ (بروکر ناشناخته)'); return false; }
        this.ok = true; this.st = 0; this.name = me.c.name; if (!n.clients.includes(this)) n.clients.push(this); me.sim.netLog(me.c.name, 'MQTT connect ' + this.host + ' id=' + id + ' ✓'); return true;
      }
      connected() { return this.ok; } state() { return this.st; } disconnect() { this.ok = false; }
      subscribe(t) { if (!this.ok) return false; if (!this.subs.includes(t)) this.subs.push(t); for (const rt in netOf().retained) if (topicMatch(t, rt)) this.inbox.push({ topic: rt, payload: netOf().retained[rt] }); me.sim.netLog(me.c.name, 'MQTT subscribe ' + t); return true; }
      unsubscribe(t) { this.subs = this.subs.filter(x => x !== t); return true; }
      publish(t, p2, a3) { if (!this.ok) return false; let payload = typeof p2 === 'string' ? p2 : Array.isArray(p2) ? p2.map(c => String.fromCharCode(c)).join('').slice(0, typeof a3 === 'number' ? a3 : undefined) : String(p2); me.sim.mqttPublish(this, t, payload, a3 === true); return true; }
      loop() { if (!this.ok) return false; const cb = this.cb; while (this.inbox.length) { const m2 = this.inbox.shift(); if (cb) { const bytes = Array.from(m2.payload).map(c => c.charCodeAt(0) & 255); me.runSync(function* () { const r = cb(m2.topic, bytes, bytes.length); if (r && r.next) yield* r; }); } } return true; }
    }
    const qclone = x => (x && typeof x === 'object') ? JSON.parse(JSON.stringify(x)) : x;
    const rtcBase = e => { if (e.st.base === undefined) { const mm = String(e.c.props.start).match(/(\d+)-(\d+)-(\d+)[ T](\d+):(\d+):(\d+)/); e.st.base = mm ? Date.UTC(+mm[1], +mm[2] - 1, +mm[3], +mm[4], +mm[5], +mm[6]) / 1000 : 1767268800; e.st.off = 0; } return e.st.base; };
    const rtcNow = e => rtcBase(e) + Math.floor(me.sim.t) + (e.st.off || 0);
    const bcd = v => (Math.floor(v / 10) << 4) | (v % 10), unbcd = b2 => ((b2 >> 4) * 10) + (b2 & 15);
    const rtcRegs = e => { const d = new Date(rtcNow(e) * 1000); return [bcd(d.getUTCSeconds()), bcd(d.getUTCMinutes()), bcd(d.getUTCHours()), d.getUTCDay() + 1, bcd(d.getUTCDate()), bcd(d.getUTCMonth() + 1), bcd(d.getUTCFullYear() % 100)]; };
    const rtcRead = (e, ptr, n) => { const r = rtcRegs(e), t = +e.c.props.temp, out = []; for (let i = 0; i < n; i++) { const reg = ptr + i; out.push(reg <= 6 ? r[reg] : reg === 0x11 ? Math.trunc(t) & 255 : reg === 0x12 ? ((Math.abs(t) % 1) * 4 & 3) << 6 : 0); } return out; };
    const rtcWrite = (e, ptr, bytes) => { const r = rtcRegs(e); let touched = false; bytes.forEach((v, i) => { if (ptr + i <= 6) { r[ptr + i] = v; touched = true; } }); if (touched) { const u = Date.UTC(2000 + unbcd(r[6]), unbcd(r[5] & 0x1f) - 1, unbcd(r[4]), unbcd(r[2] & 0x3f), unbcd(r[1]), unbcd(r[0] & 0x7f)) / 1000; e.st.off = (e.st.off || 0) + (u - rtcNow(e)); } };
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    class DT {
      constructor(a, b2, c2, d2, e2, f2) { if (typeof a === 'number' && b2 === undefined) this.u = a; else if (a instanceof DT) this.u = a.u; else if (typeof a === 'string') { const dm = a.match(/(\w{3})\s+(\d+)\s+(\d{4})/), tm = String(b2 || '00:00:00').match(/(\d+):(\d+):(\d+)/); this.u = dm && tm ? Date.UTC(+dm[3], MON.indexOf(dm[1]), +dm[2], +tm[1], +tm[2], +tm[3]) / 1000 : 0; } else this.u = Date.UTC(a < 100 ? 2000 + a : a, (b2 || 1) - 1, c2 || 1, d2 || 0, e2 || 0, f2 || 0) / 1000; }
      _d() { return new Date(this.u * 1000); } year() { return this._d().getUTCFullYear(); } month() { return this._d().getUTCMonth() + 1; } day() { return this._d().getUTCDate(); } hour() { return this._d().getUTCHours(); } minute() { return this._d().getUTCMinutes(); } second() { return this._d().getUTCSeconds(); }
      dayOfTheWeek() { return this._d().getUTCDay(); } unixtime() { return this.u; }
      toString(fmt) { const d = this._d(), p2 = (v, l = 2) => String(v).padStart(l, '0'); const buf = Array.isArray(fmt) && fmt.__c ? fmt : null, res0 = String(fmt ? api.__cs(fmt) : 'YYYY-MM-DD hh:mm:ss').replace('YYYY', p2(d.getUTCFullYear(), 4)).replace('YY', p2(d.getUTCFullYear() % 100)).replace('MMM', MON[d.getUTCMonth()]).replace('MM', p2(d.getUTCMonth() + 1)).replace('DDD', DOW[d.getUTCDay()]).replace('DD', p2(d.getUTCDate())).replace('hh', p2(d.getUTCHours())).replace('mm', p2(d.getUTCMinutes())).replace('ss', p2(d.getUTCSeconds())); if (buf) { api.__put(buf, res0); return buf; } return res0; }
      timestamp() { return this.toString('YYYY-MM-DDThh:mm:ss'); }
    }
    const i2cKind = kind => { if (!me.sim) return null; for (const e of me.sim.pers) if (e.kind === kind && isMine(e, 'SDA', wire.sda) && isMine(e, 'SCL', wire.scl)) return e; return null; };
    class RTC_DS3231 {
      constructor() { this.e = null; }
      begin() { this.e = i2cKind('DS3231'); if (!this.e) { warnOnce('rtc', 'DS3231 روی پایه‌های I2C پیدا نشد'); return false; } return true; }
      now() { return this.e ? new DT(rtcNow(this.e)) : new DT(0); } adjust(dt) { if (this.e) this.e.st.off = (this.e.st.off || 0) + (dt.u - rtcNow(this.e)); } lostPower() { return false; } getTemperature() { return this.e ? +this.e.c.props.temp : NaN; } writeSqwPinMode() { } disable32K() { } isrunning() { return true; }
    }
    Object.assign(api, {
      WiFi: WiFiObj, HTTPClient, WiFiClient, WiFiClientSecure: WiFiClient, PubSubClient, RTC_DS3231, RTC_DS1307: RTC_DS3231, DateTime: (...a2) => new DT(...a2), __DATE__: 'Jan  1 2026', __TIME__: '12:00:00',
      WL_IDLE_STATUS: 0, WL_NO_SSID_AVAIL: 1, WL_CONNECT_FAILED: 4, WL_CONNECTION_LOST: 5, WL_DISCONNECTED: 6, HTTP_CODE_OK: 200, HTTPC_ERROR_CONNECTION_REFUSED: -1,
      xQueueCreate: (n, sz) => ({ items: [], cap: n }), xQueueSend: (q, item) => { if (q.items.length >= q.cap) return 0; q.items.push(qclone(item)); return 1; }, xQueueSendToBack: (q, item) => api.xQueueSend(q, item), xQueueSendToFront: (q, item) => { if (q.items.length >= q.cap) return 0; q.items.unshift(qclone(item)); return 1; },
      *xQueueReceive(q, setter, ticks) { const t0 = me.now; while (!q.items.length) { if (ticks !== 0xFFFFFFFF && (me.now - t0) * 1000 >= ticks) return 0; yield* me.wait(0); } setter(q.items.shift()); return 1; },
      *xQueuePeek(q, setter, ticks) { const t0 = me.now; while (!q.items.length) { if (ticks !== 0xFFFFFFFF && (me.now - t0) * 1000 >= ticks) return 0; yield* me.wait(0); } setter(qclone(q.items[0])); return 1; },
      uxQueueMessagesWaiting: q => q.items.length, uxQueueSpacesAvailable: q => q.cap - q.items.length, xQueueReset: q => { q.items.length = 0; return 1; }
    });
