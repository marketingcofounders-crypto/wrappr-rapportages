import React, { useState, useMemo } from "react";
import {
  ComposedChart, Bar, Line, Area, AreaChart, BarChart, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceDot,
} from "recharts";
import {
  ChevronLeft, ChevronRight, TrendingUp, TrendingDown, Minus,
  Users, Inbox, Megaphone, Search, Activity, Lightbulb, ArrowRight, Sparkles,
  MapPin, ChevronDown, ChevronUp,
} from "lucide-react";

/* =========================================================================
   WRAPPR.NL — MARKETING WEEKRAPPORTAGE  (demo-versie met nepdata)
   -------------------------------------------------------------------------
   ⚠️  ALLE DATA HIERONDER IS MOCK / DEMO.
   Vervang straks alleen WEEKLY_DATA door de data uit je connectoren
   (Google Ads, Meta Ads, GA4, formulieren via Windsor.ai). Elk week-object
   heeft bewust deze vaste vorm:

     {
       week, dateRange,
       googleAds: { spend, impressions, clicks, ctr, cpc, conversions },
       metaAds:   { spend, reach, clicks, ctr, leads },
       ga4:       { sessions, users, bounceRate, avgDuration, sources[] },
       leads:     { total, bySource[], recent[] }
     }

   Houd deze vorm aan, dan blijft de rest van het dashboard werken.
   ========================================================================= */

const CHANNEL = {
  google: "#4F7CC9",
  meta:   "#7B6FD0",
  ga4:    "#4FA37A",
  leads:  "#E8742C", // Wrappr-oranje: de cijfers die er echt toe doen
};

const SRC_COLOR = {
  "Google Ads": "#4F7CC9",
  "Meta Ads": "#7B6FD0",
  "Organisch": "#4FA37A",
  "Direct": "#9AA0A6",
  "Doorverwijzing": "#E8742C",
  "Onbekend": "#C9C2B6",
  "Overig": "#C9C2B6",
};

const LEAD_POOL = [
  { name: "Familie Bakker", place: "Lemelerveld", source: "Google Ads", type: "Keuken wrappen", status: "Nieuw" },
  { name: "M. de Vries", place: "Raalte", source: "Meta Ads", type: "Offerte aanvraag", status: "Gebeld" },
  { name: "Familie Jansen", place: "Dalfsen", source: "Organisch", type: "Keuken + werkblad", status: "Bezoek gepland" },
  { name: "P. Hofman", place: "Ommen", source: "Google Ads", type: "Keuken wrappen", status: "Nieuw" },
  { name: "Familie Veldhuis", place: "Heino", source: "Direct", type: "Showroombezoek", status: "Gebeld" },
  { name: "J. Mulder", place: "Nijverdal", source: "Meta Ads", type: "Offerte aanvraag", status: "Nieuw" },
  { name: "Familie Koster", place: "Wijhe", source: "Organisch", type: "Keuken wrappen", status: "Bezoek gepland" },
  { name: "A. Smeenk", place: "Olst", source: "Google Ads", type: "Keuken + kasten", status: "Nieuw" },
  { name: "Familie Brinks", place: "Hardenberg", source: "Doorverwijzing", type: "Keuken wrappen", status: "Gebeld" },
  { name: "R. ten Have", place: "Zwolle", source: "Meta Ads", type: "Offerte aanvraag", status: "Nieuw" },
];

const GA4_SOURCES = ["Organisch", "Google Ads", "Meta Ads", "Direct", "Doorverwijzing"];

/* Plaatsnamen die leads invoeren bij het afrekenen (demo).
   w = relatief gewicht: dichter bij Lemelerveld = vaker. Mix Overijssel + Gelderland.
   Vervang straks door je eigen 'plaats'-veld uit de formulier-/checkout-data. */
const LOCATION_POOL = [
  { place: "Lemelerveld", w: 9 }, { place: "Raalte", w: 8 }, { place: "Zwolle", w: 7 },
  { place: "Dalfsen", w: 7 }, { place: "Heino", w: 6 }, { place: "Deventer", w: 6 },
  { place: "Ommen", w: 6 }, { place: "Nijverdal", w: 5 }, { place: "Wijhe", w: 5 },
  { place: "Apeldoorn", w: 5 }, { place: "Olst", w: 4 }, { place: "Hardenberg", w: 4 },
  { place: "Rijssen", w: 4 }, { place: "Almelo", w: 4 }, { place: "Wierden", w: 3 },
  { place: "Holten", w: 3 }, { place: "Hellendoorn", w: 3 }, { place: "Epe", w: 3 },
  { place: "Heerde", w: 3 }, { place: "Twello", w: 3 }, { place: "Zutphen", w: 3 },
  { place: "Bathmen", w: 2 }, { place: "Voorst", w: 2 }, { place: "Brummen", w: 2 },
  { place: "Elburg", w: 2 }, { place: "Nunspeet", w: 2 },
];

// Verdeel `total` leads over plaatsen (largest-remainder → som klopt precies).
function buildLocations(weekIdx, total) {
  const scored = LOCATION_POOL.map((p, k) => ({
    place: p.place,
    score: Math.max(0.05, p.w * (1 + 0.5 * Math.sin(weekIdx * 0.6 + k))),
  }));
  const sum = scored.reduce((a, b) => a + b.score, 0);
  let alloc = scored.map((s) => {
    const raw = (s.score / sum) * total;
    return { place: s.place, count: Math.floor(raw), frac: raw - Math.floor(raw) };
  });
  let left = total - alloc.reduce((a, b) => a + b.count, 0);
  alloc.sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < left; k++) alloc[k % alloc.length].count += 1;
  return alloc.filter((a) => a.count > 0)
    .sort((a, b) => b.count - a.count)
    .map(({ place, count }) => ({ place, count }));
}

/* --- Deterministische demo-data genereren (stabiel, geen random per render) --- */
function buildWeeklyData() {
  const startWeek = 9;
  const count = 16;
  const out = [];
  for (let i = 0; i < count; i++) {
    const wk = startWeek + i;
    const t = i / (count - 1);
    const wave = (p, a) => Math.sin(i * 0.8 + p) * a;

    // Google Ads — licht stijgend budget, dalende CPC (= verbeterende efficiëntie)
    const gSpend = Math.round(190 + 70 * t + wave(0, 35));
    const gCpc = +(2.1 - 0.5 * t + wave(1.2, 0.18)).toFixed(2);
    const gClicks = Math.round(gSpend / gCpc);
    const gImpr = Math.round(gClicks * (38 + wave(2, 6)));
    const gCtr = +((gClicks / gImpr) * 100).toFixed(2);
    const gConv = Math.max(2, Math.round(gClicks * (0.06 + 0.02 * t + wave(3, 0.012))));

    // Meta Ads
    const mSpend = Math.round(110 + 45 * t + wave(1, 28));
    const mReach = Math.round(9000 + 9000 * t + wave(2.5, 3200));
    const mClicks = Math.round(mReach * (0.018 + wave(0.6, 0.004)));
    const mCtr = +((mClicks / mReach) * 100).toFixed(2);
    const mLeads = Math.max(1, Math.round(mClicks * (0.045 + 0.02 * t + wave(2, 0.01))));

    // GA4
    const sessions = Math.round(420 + 330 * t + wave(0.4, 110));
    const users = Math.round(sessions * (0.82 + wave(1, 0.03)));
    const bounce = +(49 - 7 * t + wave(2.2, 4)).toFixed(1);
    const avgDur = Math.round(78 + 40 * t + wave(1.5, 18));
    // verdeling van sessies over bronnen
    const sShares = [0.42, 0.24, 0.14, 0.13, 0.07].map((s, k) => s + wave(k, 0.03));
    const sSum = sShares.reduce((a, b) => a + b, 0);
    const sources = GA4_SOURCES.map((name, k) => ({
      name,
      value: Math.round((sShares[k] / sSum) * sessions),
    }));

    // Leads (totaal): Google-conversies + Meta-leads + organisch + direct/doorverwijzing
    const organic = Math.max(1, Math.round(2 + 3 * t + wave(0.9, 1.4)));
    const referral = Math.max(0, Math.round(1 + wave(2.6, 1.2)));
    const total = gConv + mLeads + organic + referral;
    const bySource = [
      { source: "Google Ads", count: gConv },
      { source: "Meta Ads", count: mLeads },
      { source: "Organisch", count: organic },
      { source: "Doorverwijzing", count: referral },
    ].filter((b) => b.count > 0);

    const recent = Array.from({ length: 5 }, (_, k) => LEAD_POOL[(i * 2 + k) % LEAD_POOL.length]);
    const byLocation = buildLocations(i, total);

    out.push({
      week: `Wk ${wk}`,
      weekNum: wk,
      dateRange: weekRange(wk),
      googleAds: { spend: gSpend, impressions: gImpr, clicks: gClicks, ctr: gCtr, cpc: gCpc, conversions: gConv },
      metaAds: { spend: mSpend, reach: mReach, clicks: mClicks, ctr: mCtr, leads: mLeads },
      ga4: { sessions, users, bounceRate: bounce, avgDuration: avgDur, sources },
      leads: { total, bySource, recent, byLocation },
    });
  }
  return out;
}

// Grove datumrange per ISO-weeknummer in 2026 (alleen voor de demo-weergave)
function weekRange(wk) {
  const jan1 = new Date(2026, 0, 1);
  const start = new Date(jan1.getTime() + (wk - 1) * 7 * 86400000);
  const end = new Date(start.getTime() + 6 * 86400000);
  const f = (d) => `${d.getDate()} ${["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"][d.getMonth()]}`;
  return `${f(start)} – ${f(end)}`;
}

const WEEKLY_DATA = [{"week": "Wk 8", "weekNum": 8, "dateRange": "16 feb – 22 feb", "googleAds": {"spend": 557, "impressions": 11681, "clicks": 722, "ctr": 6.18, "cpc": 0.77, "conversions": 5}, "metaAds": {"spend": 191, "reach": 10468, "clicks": 334, "ctr": 2.49, "leads": 9}, "ga4": {"sessions": 1058, "users": 952, "bounceRate": 0.1, "avgDuration": 121, "sources": [{"name": "Google Ads", "value": 639}, {"name": "Meta Ads", "value": 145}, {"name": "Organisch", "value": 92}, {"name": "Direct", "value": 136}, {"name": "Overig", "value": 47}]}, "leads": {"total": 18, "bySource": [{"source": "Meta Ads", "count": 9}, {"source": "Google Ads", "count": 5}, {"source": "Direct", "count": 4}], "byLocation": [{"place": "Hardinxveld-giessendam", "count": 2}, {"place": "Apeldoorn", "count": 2}, {"place": "Zupthen", "count": 1}, {"place": "Veenendaal", "count": 1}, {"place": "Amersfoort", "count": 1}, {"place": "Kaatsheuvel", "count": 1}, {"place": "Amstelveen", "count": 1}, {"place": "Vlaardingen", "count": 1}, {"place": "Ouderkerk Aan De Amstel", "count": 1}, {"place": "Drunen", "count": 1}, {"place": "Rotterdam Zuid", "count": 1}, {"place": "Lierop", "count": 1}, {"place": "Budel", "count": 1}, {"place": "Zwijndrecht", "count": 1}, {"place": "Etten-leur", "count": 1}, {"place": "Teteringen", "count": 1}], "recent": [{"name": "Arjan", "place": "Teteringen", "source": "Meta Ads", "type": "Config 2"}, {"name": "Wilte", "place": "Apeldoorn", "source": "Google Ads", "type": "Config 2"}, {"name": "Donna albers", "place": "Apeldoorn", "source": "Meta Ads", "type": "Config 2"}, {"name": "Erik Nijssen", "place": "Etten-leur", "source": "Meta Ads", "type": "Config 2"}, {"name": "Aletta Verkerk", "place": "Zwijndrecht", "source": "Meta Ads", "type": "Config 2"}, {"name": "Ellen Ceelen", "place": "Budel", "source": "Google Ads", "type": "Config 2"}]}}, {"week": "Wk 9", "weekNum": 9, "dateRange": "23 feb – 1 mrt", "googleAds": {"spend": 427, "impressions": 11709, "clicks": 598, "ctr": 5.11, "cpc": 0.71, "conversions": 5}, "metaAds": {"spend": 210, "reach": 10759, "clicks": 321, "ctr": 2.33, "leads": 4}, "ga4": {"sessions": 915, "users": 835, "bounceRate": 0.1, "avgDuration": 86, "sources": [{"name": "Google Ads", "value": 506}, {"name": "Meta Ads", "value": 143}, {"name": "Organisch", "value": 88}, {"name": "Direct", "value": 147}, {"name": "Overig", "value": 32}]}, "leads": {"total": 18, "bySource": [{"source": "Google Ads", "count": 5}, {"source": "Direct", "count": 5}, {"source": "Meta Ads", "count": 4}], "byLocation": [{"place": "Oude Pekela", "count": 2}, {"place": "Landhorst", "count": 1}, {"place": "Gouda", "count": 1}, {"place": "Rotterdam", "count": 1}, {"place": "Zeewolde", "count": 1}, {"place": "Rijnsburg", "count": 1}, {"place": "Nieuw-vennep", "count": 1}, {"place": "Hardenberg", "count": 1}, {"place": "Deventer", "count": 1}, {"place": "Amsterdam", "count": 1}, {"place": "Arnhem", "count": 1}, {"place": "Rijswijk Zh", "count": 1}, {"place": "Amersfoort", "count": 1}, {"place": "Erica", "count": 1}, {"place": "Emmen", "count": 1}, {"place": "Nieuw-vossemeer", "count": 1}, {"place": "Zwolle", "count": 1}], "recent": [{"name": "tom wildvank", "place": "Zwolle", "source": "Google Ads", "type": "Config 2"}, {"name": "Pauline Saarloos", "place": "Nieuw-vossemeer", "source": "Meta Ads", "type": "Config 2"}, {"name": "Gerard", "place": "Emmen", "source": "Direct", "type": "Config 2"}, {"name": "Kathy Hummel", "place": "Erica", "source": "Google Ads", "type": "Config 2"}, {"name": "Ansje van Soeren", "place": "Zeewolde", "source": "Onbekend", "type": "Config 1"}, {"name": "Geeta", "place": "Amersfoort", "source": "Google Ads", "type": "Config 2"}]}}, {"week": "Wk 10", "weekNum": 10, "dateRange": "2 mrt – 8 mrt", "googleAds": {"spend": 354, "impressions": 8793, "clicks": 368, "ctr": 4.19, "cpc": 0.96, "conversions": 4}, "metaAds": {"spend": 201, "reach": 11349, "clicks": 318, "ctr": 2.21, "leads": 4}, "ga4": {"sessions": 742, "users": 677, "bounceRate": 0.1, "avgDuration": 78, "sources": [{"name": "Google Ads", "value": 379}, {"name": "Meta Ads", "value": 123}, {"name": "Organisch", "value": 90}, {"name": "Direct", "value": 112}, {"name": "Overig", "value": 38}]}, "leads": {"total": 12, "bySource": [{"source": "Direct", "count": 4}, {"source": "Meta Ads", "count": 4}, {"source": "Google Ads", "count": 4}], "byLocation": [{"place": "Lelystad", "count": 1}, {"place": "Dordrecht", "count": 1}, {"place": "Streefkerk", "count": 1}, {"place": "Utrecht", "count": 1}, {"place": "Rotterdam", "count": 1}, {"place": "Middelharnis", "count": 1}, {"place": "Nieuwerkerk Aan Den Ijssel", "count": 1}, {"place": "Zaltbommel", "count": 1}, {"place": "Sprundel", "count": 1}, {"place": "Ijsselmuiden", "count": 1}, {"place": "Heemskerk", "count": 1}, {"place": "Apeldoorn", "count": 1}], "recent": [{"name": "Kiki", "place": "Apeldoorn", "source": "Direct", "type": "Config 2"}, {"name": "Claudia Jonker", "place": "Heemskerk", "source": "Meta Ads", "type": "Config 2"}, {"name": "C. Medemblik", "place": "Ijsselmuiden", "source": "Meta Ads", "type": "Config 2"}, {"name": "Ravanne van Wanrooij", "place": "Sprundel", "source": "Direct", "type": "Config 2"}, {"name": "Kirsten van der Kolk", "place": "Zaltbommel", "source": "Google Ads", "type": "Config 2"}, {"name": "van Riet", "place": "Nieuwerkerk Aan Den Ijssel", "source": "Google Ads", "type": "Config 2"}]}}, {"week": "Wk 11", "weekNum": 11, "dateRange": "9 mrt – 15 mrt", "googleAds": {"spend": 573, "impressions": 58870, "clicks": 1054, "ctr": 1.79, "cpc": 0.54, "conversions": 6}, "metaAds": {"spend": 197, "reach": 9195, "clicks": 360, "ctr": 3.04, "leads": 7}, "ga4": {"sessions": 1308, "users": 1220, "bounceRate": 0.0, "avgDuration": 84, "sources": [{"name": "Google Ads", "value": 522}, {"name": "Meta Ads", "value": 150}, {"name": "Organisch", "value": 85}, {"name": "Direct", "value": 149}, {"name": "Overig", "value": 403}]}, "leads": {"total": 20, "bySource": [{"source": "Meta Ads", "count": 7}, {"source": "Direct", "count": 6}, {"source": "Google Ads", "count": 6}], "byLocation": [{"place": "Almelo", "count": 2}, {"place": "Velp", "count": 1}, {"place": "Schiedam", "count": 1}, {"place": "Apeldoorn", "count": 1}, {"place": "Veenendaal", "count": 1}, {"place": "Hulst", "count": 1}, {"place": "Vlissingen", "count": 1}, {"place": "Breda", "count": 1}, {"place": "Hoge Hexel", "count": 1}, {"place": "Deventer", "count": 1}, {"place": "Almere", "count": 1}, {"place": "Amsterdam", "count": 1}, {"place": "Lelystad", "count": 1}, {"place": "Zeewolde", "count": 1}, {"place": "Woerden", "count": 1}, {"place": "Roswinkel", "count": 1}, {"place": "Barneveld", "count": 1}, {"place": "Loosdrecht", "count": 1}, {"place": "Dordrecht", "count": 1}], "recent": [{"name": "Esther Boele", "place": "Dordrecht", "source": "Meta Ads", "type": "Config 2"}, {"name": "De Jong", "place": "Loosdrecht", "source": "Direct", "type": "Config 2"}, {"name": "Anne Jan Kootstra", "place": "Barneveld", "source": "Google Ads", "type": "Config 2"}, {"name": "Sandra Beld", "place": "Almelo", "source": "Google Ads", "type": "Config 2"}, {"name": "Eileen Brink", "place": "Roswinkel", "source": "Meta Ads", "type": "Config 2"}, {"name": "Miranda van Spijk", "place": "Woerden", "source": "Meta Ads", "type": "Config 2"}]}}, {"week": "Wk 12", "weekNum": 12, "dateRange": "16 mrt – 22 mrt", "googleAds": {"spend": 572, "impressions": 32910, "clicks": 658, "ctr": 2.0, "cpc": 0.87, "conversions": 5}, "metaAds": {"spend": 215, "reach": 11154, "clicks": 341, "ctr": 2.38, "leads": 14}, "ga4": {"sessions": 1143, "users": 1011, "bounceRate": 0.0, "avgDuration": 123, "sources": [{"name": "Google Ads", "value": 368}, {"name": "Meta Ads", "value": 160}, {"name": "Organisch", "value": 84}, {"name": "Direct", "value": 191}, {"name": "Overig", "value": 339}]}, "leads": {"total": 28, "bySource": [{"source": "Meta Ads", "count": 14}, {"source": "Direct", "count": 7}, {"source": "Google Ads", "count": 5}], "byLocation": [{"place": "Maastricht", "count": 2}, {"place": "Delft", "count": 2}, {"place": "Amsterdam", "count": 2}, {"place": "Valkenswaard", "count": 1}, {"place": "Deldt", "count": 1}, {"place": "Poortugaal", "count": 1}, {"place": "Hendrik Ido Ambacht", "count": 1}, {"place": "Nijkerkerveen", "count": 1}, {"place": "Nieuwerkerk Aan Den Ijssel", "count": 1}, {"place": "Renswoude", "count": 1}, {"place": "Vaassen", "count": 1}, {"place": "Oosterhout", "count": 1}, {"place": "Diemen", "count": 1}, {"place": "Heesch", "count": 1}, {"place": "Alkmaar", "count": 1}, {"place": "Langerak", "count": 1}, {"place": "Gerkesklooster", "count": 1}, {"place": "Rotterdam", "count": 1}, {"place": "Breda", "count": 1}, {"place": "Arnhem", "count": 1}, {"place": "Heerenveen", "count": 1}, {"place": "Berlicum", "count": 1}, {"place": "Meppel", "count": 1}, {"place": "Heerhugowaard", "count": 1}, {"place": "Gendringen", "count": 1}], "recent": [{"name": "karlijn wilbrink", "place": "Gendringen", "source": "Direct", "type": "Config 2"}, {"name": "Linda van gaans", "place": "Heerhugowaard", "source": "Meta Ads", "type": "Config 2"}, {"name": "Annalien", "place": "Meppel", "source": "Meta Ads", "type": "Config 2"}, {"name": "Dimitri Van de sande", "place": "Valkenswaard", "source": "Onbekend", "type": "Config 1"}, {"name": "Sigah Jalouqa", "place": "Berlicum", "source": "Google Ads", "type": "Config 2"}, {"name": "Ytsje de Vries", "place": "Heerenveen", "source": "Meta Ads", "type": "Config 2"}]}}, {"week": "Wk 13", "weekNum": 13, "dateRange": "23 mrt – 29 mrt", "googleAds": {"spend": 733, "impressions": 9490, "clicks": 408, "ctr": 4.3, "cpc": 1.8, "conversions": 9}, "metaAds": {"spend": 240, "reach": 10995, "clicks": 343, "ctr": 2.39, "leads": 12}, "ga4": {"sessions": 812, "users": 706, "bounceRate": 0.0, "avgDuration": 195, "sources": [{"name": "Google Ads", "value": 373}, {"name": "Meta Ads", "value": 166}, {"name": "Organisch", "value": 71}, {"name": "Direct", "value": 145}, {"name": "Overig", "value": 57}]}, "leads": {"total": 26, "bySource": [{"source": "Meta Ads", "count": 12}, {"source": "Google Ads", "count": 9}, {"source": "Direct", "count": 2}], "byLocation": [{"place": "Purmerend", "count": 2}, {"place": "Groningen", "count": 2}, {"place": "Harderwijk", "count": 1}, {"place": "Goor", "count": 1}, {"place": "Nijmegen", "count": 1}, {"place": "Assendelft", "count": 1}, {"place": "Leunen", "count": 1}, {"place": "Lemele", "count": 1}, {"place": "Arnhem", "count": 1}, {"place": "Amsterdam", "count": 1}, {"place": "Hengevelde", "count": 1}, {"place": "Tilburg", "count": 1}, {"place": "Losser", "count": 1}, {"place": "Heino", "count": 1}, {"place": "Terheijden", "count": 1}, {"place": "Someren", "count": 1}, {"place": "Son", "count": 1}, {"place": "Hengelo", "count": 1}, {"place": "Veenendaal", "count": 1}, {"place": "Liessel", "count": 1}, {"place": "Apeldoorn", "count": 1}, {"place": "Kesteren", "count": 1}, {"place": "Sint-michielsgestel", "count": 1}, {"place": "Emmen", "count": 1}], "recent": [{"name": "sabire korkmaz", "place": "Nijmegen", "source": "Onbekend", "type": "Config 1"}, {"name": "Dominique nieuwendijk", "place": "Emmen", "source": "Google Ads", "type": "Config 2"}, {"name": "Jules Keser", "place": "Sint-michielsgestel", "source": "Google Ads", "type": "Config 2"}, {"name": "Antonie Huibers", "place": "Kesteren", "source": "Meta Ads", "type": "Config 2"}, {"name": "Renske sikkes", "place": "Apeldoorn", "source": "Meta Ads", "type": "Config 2"}, {"name": "Wilma van Hoesel", "place": "Liessel", "source": "Meta Ads", "type": "Config 2"}]}}, {"week": "Wk 14", "weekNum": 14, "dateRange": "30 mrt – 5 apr", "googleAds": {"spend": 690, "impressions": 9697, "clicks": 394, "ctr": 4.06, "cpc": 1.75, "conversions": 5}, "metaAds": {"spend": 262, "reach": 12685, "clicks": 437, "ctr": 2.61, "leads": 8}, "ga4": {"sessions": 795, "users": 708, "bounceRate": 0.4, "avgDuration": 131, "sources": [{"name": "Google Ads", "value": 325}, {"name": "Meta Ads", "value": 187}, {"name": "Organisch", "value": 73}, {"name": "Direct", "value": 152}, {"name": "Overig", "value": 57}]}, "leads": {"total": 28, "bySource": [{"source": "Meta Ads", "count": 8}, {"source": "Direct", "count": 6}, {"source": "Google Ads", "count": 5}], "byLocation": [{"place": "Den Haag", "count": 2}, {"place": "Emmen", "count": 1}, {"place": "Zupthen", "count": 1}, {"place": "Leod", "count": 1}, {"place": "Leiden", "count": 1}, {"place": "Groningen", "count": 1}, {"place": "Nijmegen", "count": 1}, {"place": "Dongen", "count": 1}, {"place": "Sneek", "count": 1}, {"place": "Leeuwarden", "count": 1}, {"place": "Winterswijk", "count": 1}, {"place": "Honselersdijk", "count": 1}, {"place": "Oldenzaal", "count": 1}, {"place": "Borne", "count": 1}, {"place": "Doeutnchem", "count": 1}, {"place": "Kloetinge", "count": 1}, {"place": "Neer", "count": 1}, {"place": "Vlaardingen", "count": 1}, {"place": "Beek (gem. Montferland)", "count": 1}, {"place": "Leiderdorp", "count": 1}, {"place": "Den Helder", "count": 1}, {"place": "Kampen", "count": 1}, {"place": "Arnhem", "count": 1}, {"place": "Zevenbergen", "count": 1}, {"place": "Susteren", "count": 1}, {"place": "Alkmaar", "count": 1}, {"place": "Weesp", "count": 1}], "recent": [{"name": "Scheffers", "place": "Den Haag", "source": "Onbekend", "type": "Config 1"}, {"name": "Esri de Waal", "place": "Weesp", "source": "Google Ads", "type": "Config 2"}, {"name": "Thijs Vos", "place": "Alkmaar", "source": "Direct", "type": "Config 2"}, {"name": "Maritha Maassen", "place": "Susteren", "source": "Meta Ads", "type": "Config 2"}, {"name": "Cees Jansen", "place": "Zevenbergen", "source": "Direct", "type": "Config 2"}, {"name": "Joris Mollinga", "place": "Den Haag", "source": "Google Ads", "type": "Config 2"}]}}, {"week": "Wk 15", "weekNum": 15, "dateRange": "6 apr – 12 apr", "googleAds": {"spend": 761, "impressions": 11110, "clicks": 412, "ctr": 3.71, "cpc": 1.85, "conversions": 7}, "metaAds": {"spend": 245, "reach": 12802, "clicks": 412, "ctr": 2.51, "leads": 5}, "ga4": {"sessions": 763, "users": 687, "bounceRate": 0.0, "avgDuration": 114, "sources": [{"name": "Google Ads", "value": 354}, {"name": "Meta Ads", "value": 202}, {"name": "Organisch", "value": 67}, {"name": "Direct", "value": 111}, {"name": "Overig", "value": 29}]}, "leads": {"total": 25, "bySource": [{"source": "Google Ads", "count": 7}, {"source": "Meta Ads", "count": 5}, {"source": "Direct", "count": 2}], "byLocation": [{"place": "Oss", "count": 2}, {"place": "Almere", "count": 2}, {"place": "Wijk Bij Duurstede", "count": 2}, {"place": "Westervoort", "count": 1}, {"place": "Arnhem", "count": 1}, {"place": "Ouddorp", "count": 1}, {"place": "Holsloot", "count": 1}, {"place": "Herpen", "count": 1}, {"place": "Goor", "count": 1}, {"place": "Bemmel", "count": 1}, {"place": "Malden", "count": 1}, {"place": "Rotterdam", "count": 1}, {"place": "Bruchterveld", "count": 1}, {"place": "Zierikzee", "count": 1}, {"place": "Sittard", "count": 1}, {"place": "Tilburg", "count": 1}, {"place": "Zutphen", "count": 1}, {"place": "Dronten", "count": 1}, {"place": "Leusden", "count": 1}, {"place": "Culemborg", "count": 1}, {"place": "Nuenen", "count": 1}, {"place": "Harderwijk", "count": 1}], "recent": [{"name": "Joline", "place": "Harderwijk", "source": "Google Ads", "type": "Config 2"}, {"name": "Marina Koumatcheva", "place": "Almere", "source": "Onbekend", "type": "Config 1"}, {"name": "Sema Korkmaz", "place": "Nuenen", "source": "Google Ads", "type": "Config 2"}, {"name": "Noor meevis", "place": "Culemborg", "source": "Google Ads", "type": "Config 2"}, {"name": "Robert van Zandvoort", "place": "Oss", "source": "Google Ads", "type": "Config 2"}, {"name": "Davy Vugs", "place": "Leusden", "source": "Direct", "type": "Config 2"}]}}, {"week": "Wk 16", "weekNum": 16, "dateRange": "13 apr – 19 apr", "googleAds": {"spend": 565, "impressions": 11597, "clicks": 355, "ctr": 3.06, "cpc": 1.59, "conversions": 12}, "metaAds": {"spend": 242, "reach": 10523, "clicks": 306, "ctr": 2.25, "leads": 6}, "ga4": {"sessions": 671, "users": 605, "bounceRate": 0.0, "avgDuration": 126, "sources": [{"name": "Google Ads", "value": 316}, {"name": "Meta Ads", "value": 155}, {"name": "Organisch", "value": 61}, {"name": "Direct", "value": 103}, {"name": "Overig", "value": 35}]}, "leads": {"total": 29, "bySource": [{"source": "Google Ads", "count": 12}, {"source": "Meta Ads", "count": 6}], "byLocation": [{"place": "Almelo", "count": 3}, {"place": "Raalte", "count": 2}, {"place": "Lutjebroek", "count": 2}, {"place": "Oldenzaal", "count": 1}, {"place": "Winschoten", "count": 1}, {"place": "Zwaag", "count": 1}, {"place": "Andel", "count": 1}, {"place": "Wezep", "count": 1}, {"place": "Leiden", "count": 1}, {"place": "Nieuwerkerk A/d Ijjsel", "count": 1}, {"place": "Nieuwerkerk A/d Ijssel", "count": 1}, {"place": "Westerbork", "count": 1}, {"place": "Klaaswaal", "count": 1}, {"place": "Hoogerheide", "count": 1}, {"place": "Hoeven", "count": 1}, {"place": "Arnhem", "count": 1}, {"place": "Sliedrecht", "count": 1}, {"place": "Elst", "count": 1}, {"place": "Amsterdam", "count": 1}, {"place": "Nijverdal", "count": 1}, {"place": "Leeuwarden", "count": 1}, {"place": "Wierden", "count": 1}, {"place": "Midwolda", "count": 1}, {"place": "Dronten", "count": 1}, {"place": "Ede", "count": 1}], "recent": [{"name": "Sandra", "place": "Klaaswaal", "source": "Onbekend", "type": "Config 1"}, {"name": "Kirsten Boerrigter", "place": "Raalte", "source": "Google Ads", "type": "Config 2"}, {"name": "Ahmet", "place": "Ede", "source": "Meta Ads", "type": "Config 2"}, {"name": "Dana Wijnands", "place": "Dronten", "source": "Google Ads", "type": "Config 2"}, {"name": "Danella Gremmer", "place": "Midwolda", "source": "Google Ads", "type": "Config 2"}, {"name": "Miranda Speelman", "place": "Westerbork", "source": "Onbekend", "type": "Config 1"}]}}, {"week": "Wk 17", "weekNum": 17, "dateRange": "20 apr – 26 apr", "googleAds": {"spend": 467, "impressions": 3436, "clicks": 252, "ctr": 7.33, "cpc": 1.85, "conversions": 8}, "metaAds": {"spend": 239, "reach": 9769, "clicks": 254, "ctr": 2.0, "leads": 5}, "ga4": {"sessions": 583, "users": 516, "bounceRate": 0.0, "avgDuration": 127, "sources": [{"name": "Google Ads", "value": 271}, {"name": "Meta Ads", "value": 132}, {"name": "Organisch", "value": 58}, {"name": "Direct", "value": 109}, {"name": "Overig", "value": 13}]}, "leads": {"total": 24, "bySource": [{"source": "Google Ads", "count": 8}, {"source": "Meta Ads", "count": 5}, {"source": "Direct", "count": 1}], "byLocation": [{"place": "Huissen", "count": 2}, {"place": "Uithoorn", "count": 1}, {"place": "Papendrecht", "count": 1}, {"place": "Purmerend", "count": 1}, {"place": "Utrecht (maar Wordt Bavel)", "count": 1}, {"place": "Valkenswaard", "count": 1}, {"place": "Elsloo", "count": 1}, {"place": "Kampen", "count": 1}, {"place": "Kerkrade", "count": 1}, {"place": "Utrecht", "count": 1}, {"place": "Raalte", "count": 1}, {"place": "Amersfoort", "count": 1}, {"place": "Geleen", "count": 1}, {"place": "Hoogersmilde", "count": 1}, {"place": "Nieuwleusen", "count": 1}, {"place": "Ruurlo", "count": 1}, {"place": "Maasdijk", "count": 1}, {"place": "Nuth", "count": 1}, {"place": "Veghel", "count": 1}, {"place": "Bunschoten-spakenburg", "count": 1}, {"place": "Amsterdam", "count": 1}, {"place": "Urk", "count": 1}, {"place": "Almere", "count": 1}], "recent": [{"name": "M. Jonker", "place": "Almere", "source": "Meta Ads", "type": "Config 2"}, {"name": "Yvette Van de Graaf", "place": "Raalte", "source": "Onbekend", "type": "Config 1"}, {"name": "Lize Klute", "place": "Utrecht", "source": "Onbekend", "type": "Config 1"}, {"name": "Mariette Hermans", "place": "Kerkrade", "source": "Onbekend", "type": "Config 1"}, {"name": "Ruud & Monique", "place": "Huissen", "source": "Google Ads", "type": "Config 2"}, {"name": "valerie de vries", "place": "Huissen", "source": "Google Ads", "type": "Config 2"}]}}, {"week": "Wk 18", "weekNum": 18, "dateRange": "27 apr – 3 mei", "googleAds": {"spend": 368, "impressions": 1743, "clicks": 183, "ctr": 10.5, "cpc": 2.01, "conversions": 5}, "metaAds": {"spend": 153, "reach": 6942, "clicks": 196, "ctr": 2.27, "leads": 6}, "ga4": {"sessions": 390, "users": 354, "bounceRate": 0.0, "avgDuration": 126, "sources": [{"name": "Google Ads", "value": 186}, {"name": "Meta Ads", "value": 87}, {"name": "Organisch", "value": 44}, {"name": "Direct", "value": 57}, {"name": "Overig", "value": 16}]}, "leads": {"total": 18, "bySource": [{"source": "Meta Ads", "count": 6}, {"source": "Google Ads", "count": 5}, {"source": "Organisch", "count": 1}], "byLocation": [{"place": "Almere", "count": 2}, {"place": "Heerhugowaard", "count": 1}, {"place": "Stiens", "count": 1}, {"place": "Hoogeveen", "count": 1}, {"place": "Lelystad", "count": 1}, {"place": "Zwijndrecht", "count": 1}, {"place": "Medemblik", "count": 1}, {"place": "Rijswijk", "count": 1}, {"place": "Sint-oedenrode", "count": 1}, {"place": "Kampen", "count": 1}, {"place": "Hardenberg", "count": 1}, {"place": "Arnhem", "count": 1}, {"place": "Amsterdam", "count": 1}, {"place": "Vroomshoop", "count": 1}, {"place": "Zaltbommel", "count": 1}, {"place": "Schimmert", "count": 1}, {"place": "Gouda", "count": 1}], "recent": [{"name": "Anne De Haas", "place": "Gouda", "source": "Google Ads", "type": "Config 2"}, {"name": "Rik Pessers", "place": "Schimmert", "source": "Meta Ads", "type": "Config 2"}, {"name": "S.giessen", "place": "Zwijndrecht", "source": "Onbekend", "type": "Config 1"}, {"name": "Saskia krom", "place": "Zaltbommel", "source": "Meta Ads", "type": "Config 2"}, {"name": "Levina smit", "place": "Vroomshoop", "source": "Google Ads", "type": "Config 2"}, {"name": "Irene Doornbos", "place": "Lelystad", "source": "Onbekend", "type": "Config 1"}]}}, {"week": "Wk 19", "weekNum": 19, "dateRange": "4 mei – 10 mei", "googleAds": {"spend": 346, "impressions": 2076, "clicks": 211, "ctr": 10.16, "cpc": 1.64, "conversions": 6}, "metaAds": {"spend": 111, "reach": 6463, "clicks": 88, "ctr": 1.22, "leads": 0}, "ga4": {"sessions": 394, "users": 366, "bounceRate": 0.0, "avgDuration": 115, "sources": [{"name": "Google Ads", "value": 226}, {"name": "Meta Ads", "value": 44}, {"name": "Organisch", "value": 54}, {"name": "Direct", "value": 60}, {"name": "Overig", "value": 10}]}, "leads": {"total": 12, "bySource": [{"source": "Google Ads", "count": 6}, {"source": "Direct", "count": 2}], "byLocation": [{"place": "Emmeloord", "count": 1}, {"place": "Zutphen", "count": 1}, {"place": "Woerden", "count": 1}, {"place": "Den Haag", "count": 1}, {"place": "Almelo", "count": 1}, {"place": "Urk", "count": 1}, {"place": "Winterswijk", "count": 1}, {"place": "Bathmen", "count": 1}, {"place": "Heerenveen", "count": 1}, {"place": "Apeldoorn", "count": 1}, {"place": "Tiel", "count": 1}, {"place": "Vlijmen", "count": 1}], "recent": [{"name": "Romy Kolen", "place": "Vlijmen", "source": "Google Ads", "type": "Config 2"}, {"name": "Mylène Verhoeks", "place": "Tiel", "source": "Direct", "type": "Config 2"}, {"name": "Amber", "place": "Apeldoorn", "source": "Google Ads", "type": "Config 2"}, {"name": "Joeki Verheul", "place": "Den Haag", "source": "Onbekend", "type": "Config 1"}, {"name": "Baukje", "place": "Heerenveen", "source": "Direct", "type": "Config 2"}, {"name": "Lotte van den Berg", "place": "Bathmen", "source": "Google Ads", "type": "Config 2"}]}}, {"week": "Wk 20", "weekNum": 20, "dateRange": "11 mei – 17 mei", "googleAds": {"spend": 482, "impressions": 2311, "clicks": 285, "ctr": 12.33, "cpc": 1.69, "conversions": 8}, "metaAds": {"spend": 106, "reach": 8851, "clicks": 147, "ctr": 1.56, "leads": 0}, "ga4": {"sessions": 522, "users": 463, "bounceRate": 0.0, "avgDuration": 124, "sources": [{"name": "Google Ads", "value": 296}, {"name": "Meta Ads", "value": 70}, {"name": "Organisch", "value": 59}, {"name": "Direct", "value": 90}, {"name": "Overig", "value": 7}]}, "leads": {"total": 20, "bySource": [{"source": "Google Ads", "count": 8}, {"source": "Direct", "count": 4}, {"source": "Organisch", "count": 1}], "byLocation": [{"place": "Almere", "count": 2}, {"place": "Elst", "count": 2}, {"place": "Ede", "count": 2}, {"place": "Nijmegen", "count": 2}, {"place": "Utrecht", "count": 1}, {"place": "Emmen", "count": 1}, {"place": "Putten", "count": 1}, {"place": "Hoofddorp", "count": 1}, {"place": "Arnhem", "count": 1}, {"place": "Pernis", "count": 1}, {"place": "Zaltbommel", "count": 1}, {"place": "Zwolle", "count": 1}, {"place": "Raalte", "count": 1}, {"place": "Tiel", "count": 1}, {"place": "Ommen", "count": 1}, {"place": "Wijhe", "count": 1}], "recent": [{"name": "Branca Smit", "place": "Almere", "source": "Google Ads", "type": "Config 2"}, {"name": "Nicole van der Toorren", "place": "Wijhe", "source": "Google Ads", "type": "Config 2"}, {"name": "Alana boeve", "place": "Ommen", "source": "Google Ads", "type": "Config 2"}, {"name": "Martiin de Graaf", "place": "Elst", "source": "Google Ads", "type": "Config 2"}, {"name": "Liselot snijder", "place": "Elst", "source": "Onbekend", "type": "Config 1"}, {"name": "Meike van Berkel", "place": "Nijmegen", "source": "Direct", "type": "Config 2"}]}}, {"week": "Wk 21", "weekNum": 21, "dateRange": "18 mei – 24 mei", "googleAds": {"spend": 337, "impressions": 1821, "clicks": 188, "ctr": 10.32, "cpc": 1.79, "conversions": 5}, "metaAds": {"spend": 101, "reach": 10522, "clicks": 151, "ctr": 1.38, "leads": 0}, "ga4": {"sessions": 383, "users": 352, "bounceRate": 0.0, "avgDuration": 123, "sources": [{"name": "Google Ads", "value": 182}, {"name": "Meta Ads", "value": 70}, {"name": "Organisch", "value": 51}, {"name": "Direct", "value": 70}, {"name": "Overig", "value": 10}]}, "leads": {"total": 11, "bySource": [{"source": "Google Ads", "count": 5}], "byLocation": [{"place": "Amersfoort", "count": 2}, {"place": "Oldenzaal", "count": 1}, {"place": "Almere", "count": 1}, {"place": "Midsland", "count": 1}, {"place": "Vianen", "count": 1}, {"place": "Tilburg", "count": 1}, {"place": "Lutten", "count": 1}, {"place": "Drachten", "count": 1}, {"place": "Groningen", "count": 1}, {"place": "Markelo", "count": 1}], "recent": [{"name": "Judith de Graaff", "place": "Tilburg", "source": "Onbekend", "type": "Config 1"}, {"name": "Connie Hoogland", "place": "Amersfoort", "source": "Onbekend", "type": "Config 1"}, {"name": "Willem Klumpers", "place": "Markelo", "source": "Google Ads", "type": "Config 2"}, {"name": "Lindy de wildt", "place": "Vianen", "source": "Onbekend", "type": "Config 1"}, {"name": "Emma Wiebenga", "place": "Groningen", "source": "Google Ads", "type": "Config 2"}, {"name": "Van der Meulen", "place": "Drachten", "source": "Google Ads", "type": "Config 2"}]}}, {"week": "Wk 22", "weekNum": 22, "dateRange": "25 mei – 31 mei", "googleAds": {"spend": 349, "impressions": 1403, "clicks": 159, "ctr": 11.33, "cpc": 2.2, "conversions": 5}, "metaAds": {"spend": 106, "reach": 9936, "clicks": 121, "ctr": 1.21, "leads": 0}, "ga4": {"sessions": 346, "users": 319, "bounceRate": 7.2, "avgDuration": 101, "sources": [{"name": "Google Ads", "value": 148}, {"name": "Meta Ads", "value": 51}, {"name": "Organisch", "value": 55}, {"name": "Direct", "value": 63}, {"name": "Overig", "value": 29}]}, "leads": {"total": 10, "bySource": [{"source": "Google Ads", "count": 5}, {"source": "Direct", "count": 1}], "byLocation": [{"place": "Culemborg", "count": 1}, {"place": "Nieuwleusen", "count": 1}, {"place": "Utrecht", "count": 1}, {"place": "Beneden-leeuwen", "count": 1}, {"place": "Emmen", "count": 1}, {"place": "Deventer", "count": 1}, {"place": "Nijmegen", "count": 1}, {"place": "Druten", "count": 1}, {"place": "De Meern", "count": 1}, {"place": "Lelystad", "count": 1}], "recent": [{"name": "Marc de Groot", "place": "Lelystad", "source": "Google Ads", "type": "Config 2"}, {"name": "Laura Bonenkamp", "place": "De Meern", "source": "Google Ads", "type": "Config 2"}, {"name": "Charlotte Joling", "place": "Druten", "source": "Google Ads", "type": "Config 2"}, {"name": "Fatih Bilgin", "place": "Beneden-leeuwen", "source": "Onbekend", "type": "Config 1"}, {"name": "Marianne Mans", "place": "Nijmegen", "source": "Google Ads", "type": "Config 2"}, {"name": "Djolie Sijpersma", "place": "Deventer", "source": "Google Ads", "type": "Config 2"}]}}, {"week": "Wk 23", "weekNum": 23, "dateRange": "1 jun – 7 jun", "googleAds": {"spend": 351, "impressions": 1616, "clicks": 182, "ctr": 11.26, "cpc": 1.93, "conversions": 8}, "metaAds": {"spend": 107, "reach": 10419, "clicks": 153, "ctr": 1.43, "leads": 1}, "ga4": {"sessions": 351, "users": 318, "bounceRate": 0.0, "avgDuration": 111, "sources": [{"name": "Google Ads", "value": 186}, {"name": "Meta Ads", "value": 62}, {"name": "Organisch", "value": 39}, {"name": "Direct", "value": 58}, {"name": "Overig", "value": 6}]}, "leads": {"total": 15, "bySource": [{"source": "Google Ads", "count": 8}, {"source": "Direct", "count": 1}, {"source": "Meta Ads", "count": 1}], "byLocation": [{"place": "Leerdam", "count": 2}, {"place": "Utrecht", "count": 1}, {"place": "Amersfoort", "count": 1}, {"place": "Meppel", "count": 1}, {"place": "Maarssen", "count": 1}, {"place": "Culemborg", "count": 1}, {"place": "Zwolle", "count": 1}, {"place": "Apeldoorn", "count": 1}, {"place": "Duiven", "count": 1}, {"place": "Lemmer", "count": 1}, {"place": "Oldenzaal", "count": 1}, {"place": "Soesterberg", "count": 1}, {"place": "Eibergen", "count": 1}, {"place": "Deurningen", "count": 1}], "recent": [{"name": "Sabrina de Bie", "place": "Maarssen", "source": "Onbekend", "type": "Config 1"}, {"name": "Lisa Inghels", "place": "Deurningen", "source": "Google Ads", "type": "Config 2"}, {"name": "Wouter Van den bor", "place": "Meppel", "source": "Onbekend", "type": "Config 1"}, {"name": "Susanne vollema", "place": "Amersfoort", "source": "Onbekend", "type": "Config 1"}, {"name": "Mirjam Struijk", "place": "Eibergen", "source": "Google Ads", "type": "Config 2"}, {"name": "Claudette", "place": "Soesterberg", "source": "Meta Ads", "type": "Config 2"}]}}];

/* =========================================================================
   DEMO: ZOEKINTERESSE 'keuken wrappen' over het jaar (Google Trends-stijl).
   Vervang SEASON straks door je eigen zoekvolume / Trends-data
   (vorm: [{ wkNum, week, index 0-100 }]).
   ========================================================================= */
const MONTH_TICKS = { 1: "jan", 5: "feb", 9: "mrt", 14: "apr", 18: "mei", 23: "jun", 27: "jul", 31: "aug", 36: "sep", 40: "okt", 44: "nov", 49: "dec" };

function buildSeasonality() {
  // Pieken in voorjaar (nieuwjaar/voorjaar) en najaar; dip in zomer en kerst.
  const peaks = [{ c: 7, h: 30 }, { c: 16, h: 40 }, { c: 40, h: 42 }];
  const out = [];
  for (let wk = 1; wk <= 52; wk++) {
    let v = 50;
    peaks.forEach((p) => { v += p.h * Math.exp(-Math.pow((wk - p.c) / 6, 2)); });
    v -= 20 * Math.exp(-Math.pow((wk - 30) / 4.5, 2)); // zomerdip
    v -= 18 * Math.exp(-Math.pow((wk - 51) / 3, 2));   // kerstdip
    out.push({ wkNum: wk, week: String(wk), index: Math.max(8, Math.min(100, Math.round(v))) });
  }
  return out;
}
const SEASON = buildSeasonality();
const SEASON_AVG = Math.round(SEASON.reduce((a, b) => a + b.index, 0) / SEASON.length);

function demandStatus(idx) {
  if (idx >= 82) return { label: "Piek", color: "#C8553D" };
  if (idx >= 64) return { label: "Hoog", color: "#3F9D6B" };
  if (idx >= 45) return { label: "Gemiddeld", color: "#3E7C78" };
  return { label: "Laag", color: "#9AA0A6" };
}
function currentDemand(wkNum) {
  const point = SEASON.find((s) => s.wkNum === wkNum) || SEASON[SEASON.length - 1];
  const delta = ((point.index - SEASON_AVG) / SEASON_AVG) * 100;
  return { index: point.index, avg: SEASON_AVG, delta, status: demandStatus(point.index) };
}

/* =========================================================================
   ANALYSE-MOTOR — vergelijkt de gekozen week met het hele jaar.
   Genereert observaties + aanbevelingen uit de cijfers. Werkt straks
   ongewijzigd op echte data, omdat het alleen WEEKLY_DATA + SEASON leest.
   ========================================================================= */
function toneColor(t) { return { pos: "#3F9D6B", neg: "#C8553D", neu: "#9AA0A6" }[t] || "#9AA0A6"; }

function buildInsights(selIdx) {
  const w = WEEKLY_DATA[selIdx];
  const d = derive(w);
  const series = (fn) => WEEKLY_DATA.map(fn);
  const st = (arr) => ({ avg: arr.reduce((a, b) => a + b, 0) / arr.length, min: Math.min(...arr), max: Math.max(...arr) });
  const pd = (v, avg) => ((v - avg) / avg) * 100;
  const fp = (n) => Math.abs(n).toLocaleString("nl-NL", { maximumFractionDigits: 0 });

  const L = st(series((x) => x.leads.total));
  const C = st(series((x) => derive(x).costPerLead));
  const V = st(series((x) => derive(x).convRate));
  const B = st(series((x) => x.ga4.bounceRate));
  const M = st(series((x) => x.metaAds.ctr));
  const obs = [];

  // Leads
  if (w.leads.total >= L.max) {
    obs.push({ tone: "pos", title: "Recordweek voor leads", detail: `${w.leads.total} aanvragen — het hoogste van het jaar tot nu toe (gem. ${Math.round(L.avg)}).` });
  } else {
    const diff = pd(w.leads.total, L.avg);
    obs.push({ tone: diff > 8 ? "pos" : diff < -8 ? "neg" : "neu", title: diff >= 0 ? "Leads boven gemiddeld" : "Leads onder gemiddeld", detail: `${w.leads.total} aanvragen, ${fp(diff)}% ${diff >= 0 ? "boven" : "onder"} het jaargemiddelde (${Math.round(L.avg)}).` });
  }

  // Kosten per lead
  if (d.costPerLead <= C.min) {
    obs.push({ tone: "pos", title: "Laagste kosten per lead", detail: `${eur2(d.costPerLead)} per lead — je efficiëntste week tot nu toe (gem. ${eur2(C.avg)}).` });
  } else {
    const diff = pd(d.costPerLead, C.avg);
    obs.push({ tone: diff < -8 ? "pos" : diff > 8 ? "neg" : "neu", title: diff <= 0 ? "Gunstige kosten per lead" : "Kosten per lead loopt op", detail: `${eur2(d.costPerLead)} per lead, ${fp(diff)}% ${diff <= 0 ? "onder" : "boven"} gemiddeld (${eur2(C.avg)}).` });
  }

  // Sterkste kanaal deze week
  const top = [...w.leads.bySource].sort((a, b) => b.count - a.count)[0];
  if (top) {
    obs.push({ tone: "neu", title: `${top.source} trekt de kar`, detail: `${top.count} van de ${w.leads.total} leads (${Math.round((top.count / w.leads.total) * 100)}%) kwam via ${top.source}.` });
  }

  // Conversieratio
  {
    const diff = pd(d.convRate, V.avg);
    if (Math.abs(diff) > 6) obs.push({ tone: diff > 0 ? "pos" : "neg", title: diff > 0 ? "Sterke conversie van bezoek" : "Conversie blijft achter", detail: `${pct(d.convRate)} van de sessies werd lead, ${fp(diff)}% ${diff > 0 ? "boven" : "onder"} gemiddeld.` });
  }

  // Waarschuwingssignaal (bounce of Meta CTR)
  if (w.ga4.bounceRate >= B.max - 0.5) {
    obs.push({ tone: "neg", title: "Hoog bouncepercentage", detail: `${pct(w.ga4.bounceRate)} — rond het hoogste niveau van het jaar; bezoekers haken snel af.` });
  } else if (w.metaAds.ctr <= M.min + 0.02) {
    obs.push({ tone: "neg", title: "Meta CTR onder druk", detail: `${pct(w.metaAds.ctr)} klikratio op Meta — laag t.o.v. de rest van het jaar.` });
  }

  return obs.slice(0, 5);
}

function buildRecs(selIdx) {
  const w = WEEKLY_DATA[selIdx];
  const d = derive(w);
  const dem = currentDemand(w.weekNum);
  const avg = (fn) => { const a = WEEKLY_DATA.map(fn); return a.reduce((x, y) => x + y, 0) / a.length; };
  const avgCpl = avg((x) => derive(x).costPerLead);
  const avgB = avg((x) => x.ga4.bounceRate);
  const minCtr = Math.min(...WEEKLY_DATA.map((x) => x.metaAds.ctr));
  const recs = [];

  if (dem.index >= 64) {
    recs.push(`De zoekvraag naar 'keuken wrappen' staat op ${dem.index}/100 (${dem.status.label.toLowerCase()}). Goed moment om het Google Ads-budget tijdelijk op te schroeven en meer van deze piek te pakken.`);
  } else if (dem.index < 45) {
    recs.push(`De zoekvraag is met ${dem.index}/100 aan de lage kant. Houd het budget strak en leun meer op retargeting en organisch dan op koude advertenties.`);
  }
  if (d.costPerLead > avgCpl * 1.1) {
    recs.push("Kosten per lead ligt boven het jaargemiddelde — bekijk de duurste zoektermen en doelgroepen kritisch en pauzeer zwakke presteerders.");
  }
  if (w.metaAds.ctr <= minCtr + 0.02) {
    recs.push("Ververs je Meta-creatives met een nieuwe transformatie-Reel; de klikratio zakt richting het jaarlaagtepunt.");
  }
  if (w.ga4.bounceRate > avgB + 3) {
    recs.push("Bouncepercentage is hoog — check of de landingspagina snel laadt en of de boodschap aansluit op de advertentie waarop mensen klikten.");
  }
  recs.push(`Er staan ${w.leads.total} aanvragen open deze week — bel nieuwe leads het liefst binnen 24 uur, zolang ze nog 'warm' zijn.`);

  return recs.slice(0, 4);
}

/* ----------------------------- helpers ----------------------------- */
const eur = (n) => "€ " + Math.round(n).toLocaleString("nl-NL");
const eur2 = (n) => "€ " + Number(n).toLocaleString("nl-NL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (n) => Math.round(n).toLocaleString("nl-NL");
const pct = (n) => Number(n).toLocaleString("nl-NL", { maximumFractionDigits: 1 }) + "%";
const dur = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

function derive(w) {
  const totalSpend = w.googleAds.spend + w.metaAds.spend;
  const totalLeads = w.leads.total;
  const costPerLead = totalLeads ? totalSpend / totalLeads : 0;
  const convRate = w.ga4.sessions ? (totalLeads / w.ga4.sessions) * 100 : 0;
  return { totalSpend, totalLeads, costPerLead, convRate };
}

/* delta = procentuele verandering t.o.v. vorige week.
   invert=true → een daling is "goed" (bijv. kosten per lead, bounce). */
function Delta({ curr, prev, invert = false }) {
  if (prev === undefined || prev === null || prev === 0) {
    return <span style={{ color: "#9AA0A6", fontSize: 12 }}>—</span>;
  }
  const change = ((curr - prev) / prev) * 100;
  const flat = Math.abs(change) < 0.5;
  const good = invert ? change < 0 : change > 0;
  const color = flat ? "#9AA0A6" : good ? "#3F9D6B" : "#C8553D";
  const Icon = flat ? Minus : change > 0 ? TrendingUp : TrendingDown;
  return (
    <span style={{ color, fontSize: 12, fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 3 }}>
      <Icon size={13} strokeWidth={2.4} />
      {Math.abs(change).toLocaleString("nl-NL", { maximumFractionDigits: 1 })}%
    </span>
  );
}

function HeroKpi({ label, value, curr, prev, invert }) {
  return (
    <div style={{ flex: "1 1 150px", minWidth: 140 }}>
      <div style={{ fontSize: 11.5, textTransform: "uppercase", letterSpacing: ".06em", color: "#8A8478", fontWeight: 600 }}>
        {label}
      </div>
      <div className="font-display" style={{ fontSize: 30, fontWeight: 600, color: "#1C1B1A", lineHeight: 1.1, marginTop: 4 }}>
        {value}
      </div>
      <div style={{ marginTop: 4 }}>
        <Delta curr={curr} prev={prev} invert={invert} />
        <span style={{ color: "#A8A296", fontSize: 11, marginLeft: 5 }}>vs. vorige week</span>
      </div>
    </div>
  );
}

function Stat({ label, value, curr, prev, invert }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: "#8A8478", fontWeight: 600, letterSpacing: ".02em" }}>{label}</div>
      <div className="font-display" style={{ fontSize: 19, fontWeight: 600, color: "#1C1B1A", marginTop: 2 }}>{value}</div>
      {prev !== undefined && <div style={{ marginTop: 1 }}><Delta curr={curr} prev={prev} invert={invert} /></div>}
    </div>
  );
}

function Section({ title, color, icon: Icon, children }) {
  return (
    <div style={{ background: "#fff", borderRadius: 14, border: "1px solid #ECE8E1", overflow: "hidden", boxShadow: "0 1px 2px rgba(28,27,26,.04)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "13px 18px", borderLeft: `4px solid ${color}`, borderBottom: "1px solid #F1EDE6" }}>
        <span style={{ width: 30, height: 30, borderRadius: 8, background: color + "1A", color, display: "grid", placeItems: "center" }}>
          <Icon size={17} strokeWidth={2.2} />
        </span>
        <h3 className="font-display" style={{ fontSize: 15, fontWeight: 600, color: "#1C1B1A", margin: 0 }}>{title}</h3>
      </div>
      <div style={{ padding: 18 }}>{children}</div>
    </div>
  );
}

const tipStyle = {
  background: "#1C1B1A", border: "none", borderRadius: 8,
  fontSize: 12, color: "#fff", padding: "8px 11px",
};

/* ----------------------------- app ----------------------------- */
export default function WrapprDashboard() {
  const [selIdx, setSelIdx] = useState(WEEKLY_DATA.length - 1);
  const [showAllLoc, setShowAllLoc] = useState(false);
  const w = WEEKLY_DATA[selIdx];
  const prev = WEEKLY_DATA[selIdx - 1];
  const d = useMemo(() => derive(w), [w]);
  const dp = prev ? derive(prev) : {};

  const trend = useMemo(
    () => WEEKLY_DATA.map((x, i) => {
      const dd = derive(x);
      return { week: x.week, leads: dd.totalLeads, cpl: +dd.costPerLead.toFixed(0), spend: dd.totalSpend, idx: i };
    }),
    []
  );

  const last8 = (key, ch) => WEEKLY_DATA.slice(-8).map((x) => ({ week: x.week, v: x[ch][key] }));

  const insights = useMemo(() => buildInsights(selIdx), [selIdx]);
  const recs = useMemo(() => buildRecs(selIdx), [selIdx]);
  const demand = currentDemand(w.weekNum);
  const demandText =
    demand.index >= 64
      ? "Relatief veel mensen zoeken nu actief naar keuken wrappen — een gunstig moment om goed zichtbaar te zijn."
      : demand.index >= 45
      ? "De vraag zit rond het niveau dat je het hele jaar ziet: stabiel, geen uitschieter."
      : "Een rustigere periode: de zoekvraag ligt onder het jaargemiddelde.";

  return (
    <div style={{ background: "#F7F5F2", minHeight: "100vh", fontFamily: "Inter, system-ui, sans-serif", color: "#1C1B1A" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@400;500;600&display=swap');
        .font-display{font-family:'Space Grotesk',sans-serif}
        *{box-sizing:border-box}
        button:focus-visible{outline:2px solid #E8742C;outline-offset:2px}
        @media (prefers-reduced-motion: reduce){*{transition:none!important}}
      `}</style>

      {/* ---- Donkere headerbalk ---- */}
      <header style={{ background: "#1C1B1A", color: "#F7F5F2" }}>
        <div style={{ maxWidth: 1180, margin: "0 auto", padding: "16px 22px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 14 }}>
          <div>
            <div style={{ fontSize: 10.5, letterSpacing: ".22em", color: "#E8742C", fontWeight: 600 }}>MARKETING · WEEKRAPPORTAGE</div>
            <div className="font-display" style={{ fontSize: 26, fontWeight: 700, letterSpacing: ".14em", marginTop: 2 }}>
              WRAPPR<span style={{ color: "#E8742C" }}>.</span>
            </div>
          </div>

          {/* Weekkiezer */}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              onClick={() => setSelIdx((i) => Math.max(0, i - 1))}
              disabled={selIdx === 0}
              aria-label="Vorige week"
              style={navBtn(selIdx === 0)}
            ><ChevronLeft size={18} /></button>

            <div style={{ textAlign: "center", minWidth: 168, padding: "6px 14px", background: "#2A2826", borderRadius: 10, border: "1px solid #3A3835" }}>
              <div className="font-display" style={{ fontSize: 16, fontWeight: 600 }}>{w.week} · 2026</div>
              <div style={{ fontSize: 11.5, color: "#A8A296" }}>{w.dateRange}</div>
            </div>

            <button
              onClick={() => setSelIdx((i) => Math.min(WEEKLY_DATA.length - 1, i + 1))}
              disabled={selIdx === WEEKLY_DATA.length - 1}
              aria-label="Volgende week"
              style={navBtn(selIdx === WEEKLY_DATA.length - 1)}
            ><ChevronRight size={18} /></button>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 1180, margin: "0 auto", padding: "22px 22px 56px" }}>
        {/* Demo-badge */}
        <div style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 11.5, color: "#3F7D5A", background: "#E8F2EB", border: "1px solid #CDE5D7", borderRadius: 999, padding: "4px 11px", marginBottom: 18 }}>
          <span style={{ width: 7, height: 7, borderRadius: 99, background: "#3F9D6B" }} />
          Live data — leads uit Webflow form submissions · Google Ads, Meta &amp; GA4 via Windsor.ai
        </div>

        {/* ---- Hero-KPI's ---- */}
        <div style={{ background: "#fff", borderRadius: 14, border: "1px solid #ECE8E1", padding: "20px 22px", display: "flex", gap: 18, flexWrap: "wrap", boxShadow: "0 1px 2px rgba(28,27,26,.04)" }}>
          <HeroKpi label="Advertentiebudget" value={eur(d.totalSpend)} curr={d.totalSpend} prev={dp.totalSpend} />
          <HeroKpi label="Leads" value={num(d.totalLeads)} curr={d.totalLeads} prev={dp.totalLeads} />
          <HeroKpi label="Kosten per lead" value={eur2(d.costPerLead)} curr={d.costPerLead} prev={dp.costPerLead} invert />
          <HeroKpi label="Sessies" value={num(w.ga4.sessions)} curr={w.ga4.sessions} prev={prev?.ga4.sessions} />
          <HeroKpi label="Conversieratio" value={pct(d.convRate)} curr={d.convRate} prev={dp.convRate} />
        </div>

        {/* ---- Signature: weektrend leads vs kosten/lead ---- */}
        <div style={{ background: "#fff", borderRadius: 14, border: "1px solid #ECE8E1", padding: 18, marginTop: 18, boxShadow: "0 1px 2px rgba(28,27,26,.04)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8 }}>
            <h3 className="font-display" style={{ fontSize: 15, fontWeight: 600, margin: 0 }}>Weektrend — leads &amp; kosten per lead</h3>
            <span style={{ fontSize: 11.5, color: "#A8A296" }}>Klik op een week om het hele dashboard erheen te zetten</span>
          </div>
          <div style={{ display: "flex", gap: 16, fontSize: 11.5, color: "#6A645A", margin: "8px 0 4px" }}>
            <Legend color={CHANNEL.leads} label="Leads" />
            <Legend color="#1C1B1A" label="Kosten per lead (€)" line />
          </div>
          <div style={{ height: 230 }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={trend}
                margin={{ top: 8, right: 6, left: -8, bottom: 0 }}
                onClick={(e) => { if (e && e.activeTooltipIndex != null) setSelIdx(e.activeTooltipIndex); }}
              >
                <CartesianGrid vertical={false} stroke="#F0ECE4" />
                <XAxis dataKey="week" tick={{ fontSize: 11, fill: "#8A8478" }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="l" tick={{ fontSize: 11, fill: "#8A8478" }} axisLine={false} tickLine={false} width={34} />
                <YAxis yAxisId="r" orientation="right" tick={{ fontSize: 11, fill: "#8A8478" }} axisLine={false} tickLine={false} width={42} tickFormatter={(v) => "€" + v} />
                <Tooltip
                  contentStyle={tipStyle}
                  cursor={{ fill: "rgba(232,116,44,.07)" }}
                  formatter={(val, name) => name === "cpl" ? [eur(val), "Kosten/lead"] : [val, "Leads"]}
                />
                <Bar yAxisId="l" dataKey="leads" radius={[5, 5, 0, 0]} cursor="pointer" maxBarSize={30}>
                  {trend.map((row, i) => (
                    <Cell key={i} fill={i === selIdx ? CHANNEL.leads : "#F2C7A4"} />
                  ))}
                </Bar>
                <Line yAxisId="r" type="monotone" dataKey="cpl" stroke="#1C1B1A" strokeWidth={2} dot={{ r: 2.5, fill: "#1C1B1A" }} activeDot={{ r: 4 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* ---- Kanaalsecties ---- */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(330px, 1fr))", gap: 18, marginTop: 18 }}>
          {/* Google Ads */}
          <Section title="Google Ads" color={CHANNEL.google} icon={Search}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14, marginBottom: 14 }}>
              <Stat label="Besteed" value={eur(w.googleAds.spend)} curr={w.googleAds.spend} prev={prev?.googleAds.spend} />
              <Stat label="Klikken" value={num(w.googleAds.clicks)} curr={w.googleAds.clicks} prev={prev?.googleAds.clicks} />
              <Stat label="Conversies" value={num(w.googleAds.conversions)} curr={w.googleAds.conversions} prev={prev?.googleAds.conversions} />
              <Stat label="Vertoningen" value={num(w.googleAds.impressions)} curr={w.googleAds.impressions} prev={prev?.googleAds.impressions} />
              <Stat label="CTR" value={pct(w.googleAds.ctr)} curr={w.googleAds.ctr} prev={prev?.googleAds.ctr} />
              <Stat label="CPC" value={eur2(w.googleAds.cpc)} curr={w.googleAds.cpc} prev={prev?.googleAds.cpc} invert />
            </div>
            <MiniBars data={last8("conversions", "googleAds")} color={CHANNEL.google} label="Conversies / week" />
          </Section>

          {/* Meta Ads */}
          <Section title="Meta Ads" color={CHANNEL.meta} icon={Megaphone}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14, marginBottom: 14 }}>
              <Stat label="Besteed" value={eur(w.metaAds.spend)} curr={w.metaAds.spend} prev={prev?.metaAds.spend} />
              <Stat label="Bereik" value={num(w.metaAds.reach)} curr={w.metaAds.reach} prev={prev?.metaAds.reach} />
              <Stat label="Leads" value={num(w.metaAds.leads)} curr={w.metaAds.leads} prev={prev?.metaAds.leads} />
              <Stat label="Klikken" value={num(w.metaAds.clicks)} curr={w.metaAds.clicks} prev={prev?.metaAds.clicks} />
              <Stat label="CTR" value={pct(w.metaAds.ctr)} curr={w.metaAds.ctr} prev={prev?.metaAds.ctr} />
            </div>
            <MiniBars data={last8("leads", "metaAds")} color={CHANNEL.meta} label="Leads / week" />
          </Section>

          {/* GA4 */}
          <Section title="Google Analytics (GA4)" color={CHANNEL.ga4} icon={Users}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 8 }}>
              <Stat label="Sessies" value={num(w.ga4.sessions)} curr={w.ga4.sessions} prev={prev?.ga4.sessions} />
              <Stat label="Gebruikers" value={num(w.ga4.users)} curr={w.ga4.users} prev={prev?.ga4.users} />
              <Stat label="Bouncepercentage" value={pct(w.ga4.bounceRate)} curr={w.ga4.bounceRate} prev={prev?.ga4.bounceRate} invert />
              <Stat label="Gem. sessieduur" value={dur(w.ga4.avgDuration)} curr={w.ga4.avgDuration} prev={prev?.ga4.avgDuration} />
            </div>
            <div style={{ fontSize: 11, color: "#8A8478", fontWeight: 600, margin: "12px 0 2px" }}>Verkeersbronnen</div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 120, height: 120, flexShrink: 0 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={w.ga4.sources} dataKey="value" nameKey="name" innerRadius={32} outerRadius={56} paddingAngle={2} stroke="none">
                      {w.ga4.sources.map((s, i) => <Cell key={i} fill={SRC_COLOR[s.name] || "#C9C2B6"} />)}
                    </Pie>
                    <Tooltip contentStyle={tipStyle} formatter={(v, n) => [num(v) + " sessies", n]} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div style={{ flex: 1, display: "grid", gap: 5 }}>
                {w.ga4.sources.map((s) => (
                  <div key={s.name} style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12 }}>
                    <span style={{ width: 9, height: 9, borderRadius: 3, background: SRC_COLOR[s.name] || "#C9C2B6" }} />
                    <span style={{ color: "#3D3A35" }}>{s.name}</span>
                    <span style={{ marginLeft: "auto", color: "#8A8478", fontWeight: 600 }}>
                      {Math.round((s.value / w.ga4.sessions) * 100)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </Section>

          {/* Leads & formulieren */}
          <Section title="Leads & formulieren" color={CHANNEL.leads} icon={Inbox}>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 6, marginBottom: 14 }}>
              <div className="font-display" style={{ fontSize: 34, fontWeight: 600, lineHeight: 1, color: CHANNEL.leads }}>{w.leads.total}</div>
              <div style={{ fontSize: 12, color: "#8A8478", paddingBottom: 4 }}>aanvragen deze week</div>
              <div style={{ marginLeft: "auto", paddingBottom: 4 }}>
                <Delta curr={w.leads.total} prev={prev?.leads.total} />
              </div>
            </div>

            <div style={{ display: "grid", gap: 6, marginBottom: 14 }}>
              {w.leads.bySource.map((b) => {
                const share = (b.count / w.leads.total) * 100;
                return (
                  <div key={b.source} style={{ display: "flex", alignItems: "center", gap: 9, fontSize: 12 }}>
                    <span style={{ width: 78, color: "#3D3A35" }}>{b.source}</span>
                    <div style={{ flex: 1, height: 8, background: "#F1EDE6", borderRadius: 99, overflow: "hidden" }}>
                      <div style={{ width: share + "%", height: "100%", background: SRC_COLOR[b.source] || CHANNEL.leads, borderRadius: 99 }} />
                    </div>
                    <span style={{ width: 22, textAlign: "right", color: "#1C1B1A", fontWeight: 600 }}>{b.count}</span>
                  </div>
                );
              })}
            </div>

            <div style={{ fontSize: 11, color: "#8A8478", fontWeight: 600, marginBottom: 6 }}>Recente aanvragen</div>
            <div style={{ display: "grid", gap: 1, background: "#F1EDE6", borderRadius: 9, overflow: "hidden", border: "1px solid #F1EDE6" }}>
              {w.leads.recent.map((l, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 9, padding: "8px 10px", background: "#fff", fontSize: 12 }}>
                  <span style={{ width: 8, height: 8, borderRadius: 99, background: SRC_COLOR[l.source] || "#C9C2B6", flexShrink: 0 }} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, color: "#1C1B1A", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{l.name}</div>
                    <div style={{ color: "#8A8478", fontSize: 11 }}>{l.place} · {l.type}</div>
                  </div>
                  {l.status && (
                    <span style={{ marginLeft: "auto", fontSize: 10.5, fontWeight: 600, color: statusColor(l.status), background: statusColor(l.status) + "1A", padding: "2px 8px", borderRadius: 99, whiteSpace: "nowrap" }}>
                      {l.status}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </Section>
        </div>

        {/* ---- Locatie leads ---- */}
        <div style={{ marginTop: 18 }}>
          <Section title="Locatie leads" color="#B26A2C" icon={MapPin}>
            <div style={{ fontSize: 12.5, color: "#6A645A", marginBottom: 14 }}>
              Plaatsnamen die leads invoerden bij het afrekenen —{" "}
              <strong style={{ color: "#1C1B1A" }}>{w.leads.byLocation.length} plaatsen</strong>,{" "}
              {w.leads.total} aanvragen deze week.
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: "2px 28px" }}>
              {(showAllLoc ? w.leads.byLocation : w.leads.byLocation.slice(0, 10)).map((l, i) => {
                const max = w.leads.byLocation[0].count || 1;
                return (
                  <div key={l.place} style={{ display: "flex", alignItems: "center", gap: 11, padding: "8px 0", borderBottom: "1px solid #F4F0E9" }}>
                    <span className="font-display" style={{ fontSize: 12, color: "#B0A99B", width: 20, textAlign: "right", flexShrink: 0 }}>{i + 1}</span>
                    <span style={{ fontSize: 13, color: "#1C1B1A", fontWeight: 500, width: 110, flexShrink: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{l.place}</span>
                    <div style={{ flex: 1, height: 7, background: "#F1EDE6", borderRadius: 99, overflow: "hidden", minWidth: 30 }}>
                      <div style={{ width: (l.count / max) * 100 + "%", height: "100%", background: "#B26A2C", borderRadius: 99 }} />
                    </div>
                    <span className="font-display" style={{ fontSize: 13, fontWeight: 600, color: "#1C1B1A", width: 22, textAlign: "right", flexShrink: 0 }}>{l.count}</span>
                  </div>
                );
              })}
            </div>

            {w.leads.byLocation.length > 10 && (
              <button
                onClick={() => setShowAllLoc((v) => !v)}
                style={{
                  marginTop: 14, display: "inline-flex", alignItems: "center", gap: 6,
                  fontSize: 12.5, fontWeight: 600, color: "#B26A2C",
                  background: "#FBF3EA", border: "1px solid #EedFcd", borderRadius: 9,
                  padding: "8px 14px", cursor: "pointer", fontFamily: "inherit",
                }}
              >
                {showAllLoc ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                {showAllLoc ? "Toon minder" : `Toon alle ${w.leads.byLocation.length} plaatsen`}
              </button>
            )}
          </Section>
        </div>

        {/* ---- Marktvraag / zoekinteresse ---- */}
        <div style={{ marginTop: 18 }}>
          <Section title="Marktvraag — zoekinteresse 'keuken wrappen'" color="#3E7C78" icon={Activity}>
            <div style={{ display: "flex", gap: 24, flexWrap: "wrap", alignItems: "center" }}>
              <div style={{ flex: "0 0 210px", minWidth: 190 }}>
                <div style={{ fontSize: 11, color: "#8A8478", fontWeight: 600, textTransform: "uppercase", letterSpacing: ".05em" }}>Zoekinteresse nu</div>
                <div style={{ display: "flex", alignItems: "baseline", gap: 4, marginTop: 4 }}>
                  <span className="font-display" style={{ fontSize: 42, fontWeight: 700, color: "#1C1B1A", lineHeight: 1 }}>{demand.index}</span>
                  <span style={{ fontSize: 14, color: "#A8A296" }}>/ 100</span>
                </div>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 9, fontSize: 12, fontWeight: 600, color: demand.status.color, background: demand.status.color + "1A", padding: "4px 12px", borderRadius: 999 }}>
                  {demand.status.label}
                  <span style={{ color: "#8A8478", fontWeight: 500 }}>
                    · {demand.delta >= 0 ? "+" : "−"}{Math.abs(Math.round(demand.delta))}% t.o.v. jaargem.
                  </span>
                </div>
                <p style={{ fontSize: 12.5, color: "#6A645A", lineHeight: 1.5, marginTop: 13, marginBottom: 0 }}>{demandText}</p>
              </div>

              <div style={{ flex: 1, minWidth: 280, height: 175 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={SEASON} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="demGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3E7C78" stopOpacity={0.28} />
                        <stop offset="100%" stopColor="#3E7C78" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="#F0ECE4" />
                    <XAxis dataKey="wkNum" tick={{ fontSize: 10, fill: "#A8A296" }} axisLine={false} tickLine={false} interval={0} tickFormatter={(v) => MONTH_TICKS[v] || ""} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "#A8A296" }} axisLine={false} tickLine={false} width={32} />
                    <Tooltip contentStyle={tipStyle} formatter={(v) => [v + " / 100", "Zoekinteresse"]} labelFormatter={(l) => "Week " + l} />
                    <Area type="monotone" dataKey="index" stroke="#3E7C78" strokeWidth={2} fill="url(#demGrad)" />
                    <ReferenceDot x={w.weekNum} y={demand.index} r={5} fill="#E8742C" stroke="#fff" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
            <p style={{ fontSize: 11.5, color: "#A8A296", marginTop: 12, marginBottom: 0 }}>
              Demo-curve — de oranje stip is de geselecteerde week. Koppel later Google Trends of je eigen zoekvolume-data om dit te onderbouwen.
            </p>
          </Section>
        </div>

        {/* ---- Duiding & aanbevelingen ---- */}
        <div style={{ marginTop: 18 }}>
          <Section title={`Wat ons opviel — ${w.week} t.o.v. de rest van het jaar`} color="#1C1B1A" icon={Sparkles}>
            <div style={{ display: "grid", gap: 11 }}>
              {insights.map((o, i) => (
                <div key={i} style={{ display: "flex", gap: 11, alignItems: "flex-start" }}>
                  <span style={{ width: 9, height: 9, borderRadius: 99, marginTop: 5, flexShrink: 0, background: toneColor(o.tone) }} />
                  <div style={{ fontSize: 13, lineHeight: 1.45 }}>
                    <span style={{ fontWeight: 600, color: "#1C1B1A" }}>{o.title}.</span>{" "}
                    <span style={{ color: "#5C574F" }}>{o.detail}</span>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ height: 1, background: "#F1EDE6", margin: "16px 0" }} />

            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 11 }}>
              <Lightbulb size={16} color="#E8742C" />
              <span className="font-display" style={{ fontSize: 13.5, fontWeight: 600 }}>Aanbevelingen</span>
            </div>
            <div style={{ display: "grid", gap: 9 }}>
              {recs.map((r, i) => (
                <div key={i} style={{ display: "flex", gap: 9, alignItems: "flex-start", fontSize: 13, color: "#3D3A35", lineHeight: 1.45 }}>
                  <ArrowRight size={15} color="#E8742C" style={{ marginTop: 2, flexShrink: 0 }} />
                  <span>{r}</span>
                </div>
              ))}
            </div>

            <p style={{ fontSize: 11.5, color: "#A8A296", marginTop: 16, marginBottom: 0 }}>
              Automatisch afgeleid uit je cijfers van deze week (leads + Windsor).
            </p>
          </Section>
        </div>

        <footer style={{ marginTop: 26, fontSize: 11.5, color: "#A8A296", textAlign: "center" }}>
          Wrappr.nl · Marketing weekrapportage · Lemelerveld, Overijssel
        </footer>
      </main>
    </div>
  );
}

/* ----------------------------- kleine onderdelen ----------------------------- */
function navBtn(disabled) {
  return {
    width: 36, height: 36, borderRadius: 10, border: "1px solid #3A3835",
    background: disabled ? "#222020" : "#2A2826", color: disabled ? "#5A564F" : "#F7F5F2",
    display: "grid", placeItems: "center", cursor: disabled ? "default" : "pointer",
  };
}

function statusColor(s) {
  return { "Nieuw": "#E8742C", "Gebeld": "#4F7CC9", "Bezoek gepland": "#3F9D6B" }[s] || "#9AA0A6";
}

function Legend({ color, label, line }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      <span style={{ width: line ? 14 : 10, height: line ? 2.5 : 10, borderRadius: line ? 2 : 3, background: color }} />
      {label}
    </span>
  );
}

function MiniBars({ data, color, label }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: "#8A8478", fontWeight: 600, marginBottom: 4 }}>{label}</div>
      <div style={{ height: 76 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
            <XAxis dataKey="week" tick={{ fontSize: 9.5, fill: "#A8A296" }} axisLine={false} tickLine={false} interval={1} />
            <Tooltip contentStyle={tipStyle} cursor={{ fill: "rgba(0,0,0,.04)" }} formatter={(v) => [v, ""]} labelStyle={{ color: "#fff" }} />
            <Bar dataKey="v" fill={color} radius={[3, 3, 0, 0]} maxBarSize={20} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}