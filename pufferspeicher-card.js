/* Pufferspeicher-Karte für Home Assistant – 2 Tanks mit je 3 Fühlern */
const DEFAULTS = {
  title: "Pufferspeicher",
  tank1_name: "Puffer 1",
  tank2_name: "Puffer 2",
  volume: 1000, // Liter je Tank
  t_min: 35, // °C = 0 %
  t_max: 85, // °C = 100 %
  swap: true, // Tank 1 rechts, Tank 2 links
  dark: true, // immer dunkel; false = Farben des HA-Themes
};
const POS = ["top", "mid", "bottom"];
const POS_LABEL = { top: "oben", mid: "Mitte", bottom: "unten" };
const SENSORS = [1, 2].flatMap((t) => POS.map((p) => `tank${t}_${p}`));
const KWH_PER_L_K = 0.001163;

// Farbverlauf kalt -> heiß
const STOPS = [
  [0, [62, 112, 245]],
  [0.35, [72, 45, 230]],
  [0.65, [150, 30, 140]],
  [1, [232, 45, 32]],
];

// Umriss des Speichers
const BODY =
  "M20 44Q20 36 28 32Q80 4 132 32Q140 36 140 44V262Q140 270 132 274Q80 302 28 274Q20 270 20 262Z";
const clamp = (x) => Math.min(1, Math.max(0, x));
function color(f) {
  f = clamp(f);
  let i = 1;
  while (i < STOPS.length - 1 && f > STOPS[i][0]) i++;
  const [a, ca] = STOPS[i - 1];
  const [b, cb] = STOPS[i];
  const k = (f - a) / (b - a);
  return `rgb(${ca.map((c, n) => Math.round(c + (cb[n] - c) * k)).join(",")})`;
}
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

class PufferspeicherCard extends HTMLElement {
  setConfig(config) {
    const c = { ...DEFAULTS, ...config };
    for (const k of ["volume", "t_min", "t_max"]) c[k] = Number(c[k]);
    if (!(c.t_max > c.t_min)) throw new Error("t_max muss größer als t_min sein");
    if (!(c.volume > 0)) throw new Error("volume muss größer als 0 sein");
    this._config = c;
    this._key = null;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", (e) => this._moreInfo(e));
      this.shadowRoot.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          this._moreInfo(e);
        }
      });
    }
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  _moreInfo(e) {
    const entityId = e.target.closest?.("[data-entity]")?.dataset.entity;
    if (!entityId) return;
    this.dispatchEvent(
      new CustomEvent("hass-more-info", {
        detail: { entityId },
        bubbles: true,
        composed: true,
      })
    );
  }

  _temp(key) {
    const s = this._hass.states[this._config[key]]?.state;
    const v = parseFloat(s);
    return Number.isFinite(v) ? v : null;
  }

  _num(v, digits) {
    return v.toLocaleString(this._hass.locale?.language || "de", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  }

  _render() {
    if (!this._config || !this._hass) return;
    const c = this._config;
    const temps = SENSORS.map((k) => this._temp(k));
    const key = JSON.stringify([temps, this._hass.locale?.language]);
    if (key === this._key) return;
    this._key = key;

    const frac = (t) => clamp((t - c.t_min) / (c.t_max - c.t_min));
    const mean = (ts) =>
      ts.includes(null) ? null : ts.reduce((s, t) => s + frac(t), 0) / ts.length;
    const total = mean(temps);
    const pct = (f) => (f === null ? "–" : `${Math.round(f * 100)} %`);
    const kwh = temps.includes(null)
      ? null
      : temps.reduce(
          (s, t) => s + Math.max(0, t - c.t_min) * (c.volume / 3) * KWH_PER_L_K,
          0
        );

    const missing = SENSORS.filter((_, i) => temps[i] === null);

    // Tank als stehender Zylinder mit gewölbten Böden; Farbfläche = Schichttemperatur
    const tank = (n) => {
      const ts = temps.slice((n - 1) * 3, n * 3);
      const y = [72, 153, 234];
      const stops = ts
        .map((t, i) =>
          t === null
            ? ""
            : `<stop offset="${(y[i] - 18) / 270}" stop-color="${color(frac(t))}"/>`
        )
        .join("");
      const fill = stops ? `url(#g${n})` : "#888";
      const rows = ts
        .map((t, i) => {
          const id = c[`tank${n}_${POS[i]}`] || "";
          const txt = t === null ? "–" : `${this._num(t, 1)} °C`;
          return `<g class="row" role="button" tabindex="0" data-entity="${esc(id)}"
            aria-label="${esc(c[`tank${n}_name`])} ${POS_LABEL[POS[i]]}: ${txt}">
            <rect x="42" y="${y[i] - 27}" width="76" height="52" fill="transparent"/>
            <text class="pos" x="80" y="${y[i] - 9}">${POS_LABEL[POS[i]]}</text>
            <text class="t" x="80" y="${y[i] + 13}">${txt}</text></g>`;
        })
        .join("");
      return `<div class="tankbox">
        <div class="name">${esc(c[`tank${n}_name`])}</div>
        <svg class="tank" viewBox="16 14 128 278">
          <defs>
            <linearGradient id="g${n}" gradientUnits="userSpaceOnUse" x1="0" y1="18" x2="0" y2="288">${stops}</linearGradient>
            <linearGradient id="s${n}"><stop offset="0" stop-color="#000" stop-opacity=".28"/>
              <stop offset=".28" stop-color="#fff" stop-opacity=".1"/><stop offset=".6" stop-color="#000" stop-opacity="0"/>
              <stop offset="1" stop-color="#000" stop-opacity=".32"/></linearGradient>
          </defs>
          <path d="${BODY}" fill="${fill}"/>
          <path class="outline" d="${BODY}" fill="url(#s${n})"/>
          ${rows}
        </svg>
        <div class="tpct">${pct(mean(ts))}</div></div>`;
    };

    // Akku aus 10 schrägen Segmenten
    const cells = Array.from({ length: 10 }, (_, i) => {
      const p = clamp((total ?? 0) * 10 - i) * 100;
      return `<i style="background:linear-gradient(to right,${color(total ?? 0)} ${p}%,var(--cell) ${p}%)"></i>`;
    }).join("");

    this.shadowRoot.innerHTML = `<style>
      ha-card { --navy: #1b3664; --navy2: #132849; --red: #d5312e;
        --cell: rgba(128,128,128,.22);
        padding: 16px; container-type: inline-size; color: var(--primary-text-color); }
      .title { display: flex; align-items: center; gap: 10px; font-size: 1.2em; font-weight: 500; margin-bottom: 14px; }
      .title::before { content: ""; width: 8px; height: 20px; margin-left: 3px; border-radius: 2px;
        background: var(--red); transform: skewX(-16deg); }
      .head { display: flex; align-items: center; gap: 20px; margin-bottom: 20px; }
      .panel { background: linear-gradient(var(--navy), var(--navy2)); color: #fff; padding: 12px 16px;
        border-bottom: 3px solid var(--red); clip-path: polygon(10px 0, 100% 0, 100% 100%, 0 100%, 0 10px); }
      .big { font-size: 2.2em; font-weight: 600; line-height: 1; white-space: nowrap; }
      .kwh { font-size: .85em; color: #cdd7e8; margin-top: 6px; white-space: nowrap; }
      .batt { flex: 1; display: flex; align-items: center; min-width: 0; margin-right: 6px; transform: skewX(-16deg); }
      .shell { flex: 1; display: flex; gap: 3px; height: 46px; box-sizing: border-box; padding: 4px;
        border: 2px solid var(--secondary-text-color); border-radius: 6px; }
      .shell i { flex: 1; border-radius: 2px; }
      .cap { width: 5px; height: 18px; border-radius: 0 3px 3px 0; background: var(--secondary-text-color); }
      .tanks { display: flex; justify-content: center; gap: 24px; }
      .tankbox { flex: 1; max-width: 190px; text-align: center; min-width: 0; }
      .name { margin-bottom: 4px; font-weight: 500; }
      .tank { display: block; width: 100%; max-width: 145px; margin: 0 auto; filter: drop-shadow(0 5px 7px rgba(0,0,0,.28)); }
      .tank text { text-anchor: middle; fill: #fff; font-family: inherit; }
      .outline { stroke: rgba(0,0,0,.55); stroke-width: 1.5; }
      .row { cursor: pointer; outline: none; }
      .row:focus-visible rect { stroke: #fff; stroke-width: 2; }
      .row text { text-shadow: 0 1px 3px rgba(0,0,0,.55); }
      .pos { font-size: 12px; } .t { font-size: 20px; font-weight: 600; }
      .tpct { display: inline-block; margin-top: 10px; padding: 5px 16px; font-size: 1.1em; font-weight: 600; color: #fff;
        background: linear-gradient(var(--navy), var(--navy2)); border-bottom: 2px solid var(--red);
        clip-path: polygon(7px 0, 100% 0, 100% 100%, 0 100%, 0 7px); }
      .scale { height: 8px; border-radius: 4px; margin-top: 18px;
        background: linear-gradient(to right, ${STOPS.map(([p, x]) => `rgb(${x}) ${p * 100}%`).join(",")}); }
      .lab { display: flex; justify-content: space-between; font-size: .8em; margin-top: 4px;
        color: var(--secondary-text-color); }
      .warn { margin-top: 12px; font-size: .9em; color: var(--error-color, #db4437); overflow-wrap: anywhere; }
      @container (max-width: 340px) { .tanks { gap: 10px; } .head { gap: 14px; } .big { font-size: 1.7em; } .panel { padding: 10px 12px; } .shell { gap: 2px; } }
      ha-card.dark { --primary-text-color: #e6e7e9; --secondary-text-color: #9a9da3;
        background: linear-gradient(150deg, #25272b, #191a1d); border-color: #333; }
    </style>
    <ha-card class="${c.dark ? "dark" : ""}">
      ${c.title ? `<div class="title">${esc(c.title)}</div>` : ""}
      <div class="head">
        <div class="panel"><div class="big">${pct(total)}</div>
          <div class="kwh">${kwh === null ? "–" : this._num(kwh, 0)} kWh nutzbar</div></div>
        <div class="batt"><div class="shell">${cells}</div><div class="cap"></div></div>
      </div>
      <div class="tanks">${c.swap ? tank(2) + tank(1) : tank(1) + tank(2)}</div>
      <div class="scale"></div>
      <div class="lab"><span>${c.t_min} °C = 0 %</span><span>${c.t_max} °C = 100 %</span></div>
      ${missing.length
        ? `<div class="warn">Kein Messwert: ${missing.map((k) => esc(c[k] || k)).join(", ")}</div>`
        : ""}
    </ha-card>`;
  }

  getCardSize() {
    return 9;
  }
  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  static getStubConfig() {
    return { ...DEFAULTS };
  }

  static getConfigForm() {
    const labels = {
      title: "Titel",
      volume: "Volumen je Tank (Liter)",
      t_min: "Temperatur für 0 % (°C)",
      t_max: "Temperatur für 100 % (°C)",
      swap: "Tank 1 rechts anzeigen",
      dark: "Immer dunkles Design",
    };
    for (const n of [1, 2]) {
      labels[`tank${n}_name`] = `Tank ${n}: Name`;
      for (const p of POS) labels[`tank${n}_${p}`] = `Tank ${n}: Fühler ${POS_LABEL[p]}`;
    }
    const text = (name) => ({ name, selector: { text: {} } });
    const num = (name, min, max) => ({
      name,
      selector: { number: { min, max, mode: "box" } },
    });
    const ent = (name) => ({
      name,
      required: true,
      selector: { entity: { domain: "sensor", device_class: "temperature" } },
    });
    return {
      schema: [
        text("title"),
        ...[1, 2].flatMap((n) => [
          text(`tank${n}_name`),
          ...POS.map((p) => ent(`tank${n}_${p}`)),
        ]),
        num("volume", 1, 100000),
        num("t_min", 0, 100),
        num("t_max", 0, 120),
        { name: "swap", selector: { boolean: {} } },
        { name: "dark", selector: { boolean: {} } },
      ],
      computeLabel: (s) => labels[s.name] ?? s.name,
    };
  }
}

if (!customElements.get("pufferspeicher-card")) {
  customElements.define("pufferspeicher-card", PufferspeicherCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "pufferspeicher-card",
    name: "Pufferspeicher",
    description: "Zwei Pufferspeicher mit Schichttemperaturen und Ladestand",
  });
}

/* Verlauf des Ladestands: Laden und Entladen als zwei Farben in einem Diagramm */
const VERLAUF = {
  title: "Ladestand",
  entity: "sensor.puffer_ladestand",
  hours: 24,
  threshold: 7, // Prozentpunkte in Gegenrichtung, ab denen ein Wendepunkt gilt
  color_charge: "#f5b82e",
  color_discharge: "#4c8dff",
  dark: true,
};
const STEP = 300; // Sekunden je Bildpunkt der Kurve

// teilt die Kurve an ihren Wendepunkten: [{ von, bis, laden }]
function phasen(v, schwelle) {
  const idx = v.map((x, i) => (x === null ? -1 : i)).filter((i) => i >= 0);
  if (idx.length < 2) return [];
  const teile = [];
  let start = idx[0], hoch = idx[0], tief = idx[0], laden = null;
  const wende = (i) => {
    if (i > start) teile.push({ von: start, bis: i, laden });
    start = i;
  };
  for (const i of idx) {
    if (v[i] >= v[hoch]) hoch = i;
    if (v[i] <= v[tief]) tief = i;
    if (laden !== true && v[i] - v[tief] >= schwelle) {
      if (laden === null) laden = false;
      wende(tief);
      laden = true;
      hoch = i;
    } else if (laden !== false && v[hoch] - v[i] >= schwelle) {
      if (laden === null) laden = true;
      wende(hoch);
      laden = false;
      tief = i;
    }
  }
  const ende = idx[idx.length - 1];
  if (laden === null) laden = v[ende] > v[start];
  if (ende > start) teile.push({ von: start, bis: ende, laden });
  return teile;
}

class PufferVerlaufCard extends HTMLElement {
  setConfig(config) {
    this._config = { ...VERLAUF, ...config };
    this._geladen = 0;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    if (this._hass) this.hass = this._hass;
  }

  set hass(hass) {
    this._hass = hass;
    // höchstens einmal je Minute neu laden
    if (this._config && !this._laeuft && Date.now() - this._geladen > 60000) this._laden();
  }

  async _laden() {
    const c = this._config;
    this._laeuft = true;
    this._geladen = Date.now();
    try {
      const ende = Date.now() / 1000;
      const start = ende - c.hours * 3600;
      const r = await this._hass.callWS({
        type: "history/history_during_period",
        start_time: new Date(start * 1000).toISOString(),
        end_time: new Date(ende * 1000).toISOString(),
        entity_ids: [c.entity],
        minimal_response: true,
        no_attributes: true,
      });
      const roh = r[c.entity] || [];
      const n = Math.round((c.hours * 3600) / STEP);
      const stufen = [];
      for (let i = 0, k = -1; i <= n; i++) {
        const t = start + i * STEP;
        while (k + 1 < roh.length && (roh[k + 1].lu ?? roh[k + 1].lc) <= t) k++;
        const x = k < 0 ? NaN : parseFloat(roh[k].s);
        stufen.push(Number.isFinite(x) ? x : null);
      }
      // leichtes Glätten (±15 Minuten) gegen springende Fühler
      this._werte = stufen.map((x, i) => {
        if (x === null) return null;
        const w = stufen.slice(Math.max(0, i - 3), i + 4).filter((y) => y !== null);
        return w.reduce((a, b) => a + b, 0) / w.length;
      });
      this._start = start;
      this._fehler = null;
    } catch (e) {
      this._fehler = "Verlauf konnte nicht geladen werden";
      console.error("puffer-verlauf-card", e);
    }
    this._laeuft = false;
    this._render();
  }

  _render() {
    const c = this._config;
    const v = this._werte || [];
    const n = Math.max(1, v.length - 1);
    const L = 34, R = 352, T = 12, B = 178;
    const X = (i) => L + (i / n) * (R - L);
    const Y = (p) => B - (clamp(p / 100) * (B - T));
    const teile = phasen(v, Number(c.threshold));

    let kurven = "";
    for (const { von, bis, laden } of teile) {
      const farbe = esc(laden ? c.color_charge : c.color_discharge);
      // Lücken ohne Messwert nicht verbinden
      let stueck = [];
      const zeichne = () => {
        if (stueck.length > 1) {
          const linie = stueck.map((i) => `${X(i).toFixed(1)} ${Y(v[i]).toFixed(1)}`).join("L");
          kurven += `<path d="M${linie}L${X(stueck.at(-1)).toFixed(1)} ${B}L${X(stueck[0]).toFixed(1)} ${B}Z" fill="${farbe}" opacity=".16"/>
            <path class="kurve" data-laden="${laden}" d="M${linie}" stroke="${farbe}"/>`;
        }
        stueck = [];
      };
      for (let i = von; i <= bis; i++) v[i] === null ? zeichne() : stueck.push(i);
      zeichne();
    }

    const netz = [0, 25, 50, 75, 100]
      .map((p) => `<path class="netz" d="M${L} ${Y(p)}H${R}"/><text x="${L - 6}" y="${Y(p) + 4}" text-anchor="end">${p}</text>`)
      .join("");
    let zeiten = "";
    const schritt = c.hours > 24 ? 12 : c.hours > 12 ? 4 : 2;
    v.forEach((_, i) => {
      const d = new Date((this._start + i * STEP) * 1000);
      if (d.getMinutes() * 60 + d.getSeconds() < STEP && d.getHours() % schritt === 0 && X(i) > L + 8 && X(i) < R - 8)
        zeiten += `<path class="netz" d="M${X(i)} ${T}V${B}"/><text x="${X(i)}" y="${B + 16}" text-anchor="middle">${d.getHours()}:00</text>`;
    });

    this.shadowRoot.innerHTML = `<style>
      ha-card { padding: 16px; color: var(--primary-text-color); }
      ha-card.dark { --primary-text-color: #e6e7e9; --secondary-text-color: #9a9da3;
        background: linear-gradient(150deg, #25272b, #191a1d); border-color: #333; }
      .title { display: flex; align-items: center; gap: 10px; font-size: 1.2em; font-weight: 500; margin-bottom: 8px; }
      .title::before { content: ""; width: 8px; height: 20px; margin-left: 3px; border-radius: 2px;
        background: #d5312e; transform: skewX(-16deg); }
      svg { display: block; width: 100%; touch-action: pan-y; }
      text { font-size: 11px; fill: var(--secondary-text-color); }
      .netz { stroke: rgba(128,128,128,.25); stroke-width: 1; fill: none; }
      .kurve { fill: none; stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; }
      #zeiger { stroke: var(--secondary-text-color); stroke-dasharray: 3 3; }
      .fuss { display: flex; justify-content: space-between; gap: 12px; margin-top: 8px; font-size: .9em; min-height: 1.4em; }
      .leg { display: flex; gap: 16px; } .leg span::before { content: ""; display: inline-block; width: 14px; height: 4px;
        border-radius: 2px; margin-right: 6px; vertical-align: middle; background: var(--f); }
      #wert { color: var(--secondary-text-color); white-space: nowrap; }
    </style>
    <ha-card class="${c.dark ? "dark" : ""}">
      ${c.title ? `<div class="title">${esc(c.title)}</div>` : ""}
      <svg viewBox="0 0 360 200">${netz}${zeiten}${kurven}<path id="zeiger"/>
        ${teile.length ? "" : `<text x="193" y="99" text-anchor="middle">${this._fehler || "Noch keine Daten"}</text>`}</svg>
      <div class="fuss"><div class="leg"><span style="--f:${esc(c.color_charge)}">Laden</span>
        <span style="--f:${esc(c.color_discharge)}">Entladen</span></div><div id="wert"></div></div>
    </ha-card>`;

    // Antippen oder Überfahren zeigt Uhrzeit und Wert
    const svg = this.shadowRoot.querySelector("svg");
    const zeiger = this.shadowRoot.getElementById("zeiger");
    const wert = this.shadowRoot.getElementById("wert");
    svg.onpointermove = svg.onpointerdown = (e) => {
      const b = svg.getBoundingClientRect();
      const i = Math.round(clamp((((e.clientX - b.left) / b.width) * 360 - L) / (R - L)) * n);
      if (v[i] === null || v[i] === undefined) return svg.onpointerleave();
      zeiger.setAttribute("d", `M${X(i)} ${T}V${B}`);
      const uhr = new Date((this._start + i * STEP) * 1000).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
      wert.textContent = `${uhr} Uhr: ${Math.round(v[i])} %`;
    };
    svg.onpointerleave = () => {
      zeiger.removeAttribute("d");
      wert.textContent = "";
    };
  }

  getCardSize() {
    return 5;
  }
  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }
  static getStubConfig() {
    return { ...VERLAUF };
  }
}

if (!customElements.get("puffer-verlauf-card")) {
  customElements.define("puffer-verlauf-card", PufferVerlaufCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "puffer-verlauf-card",
    name: "Puffer Verlauf",
    description: "Ladestand mit getrennten Farben für Laden und Entladen",
  });
}
