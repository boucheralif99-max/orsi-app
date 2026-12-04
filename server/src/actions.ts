// Actions for «عرسي». All content rows are the bride's own entries.
// Analytics events carry only an anonymous visitor id plus section/feature
// labels — never plan content — and feed the PIN-gated admin dashboard.

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { asc, desc, eq } from "drizzle-orm";
import * as schema from "./schema";

function db(ctx: Ctx) {
  return ctx.db<typeof schema>();
}

const okResponse = z.object({ ok: z.literal(true) });
type Ok = z.infer<typeof okResponse>;
const OK: Ok = { ok: true };

async function putImage(
  ctx: Ctx,
  prefix: string,
  dataBase64: string,
  mimeType: string,
): Promise<string> {
  const bytes = Buffer.from(dataBase64, "base64");
  const key = `${prefix}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await ctx.blobs.put(key, bytes, { contentType: mimeType });
  return key;
}

async function imageUrl(ctx: Ctx, key: string | null): Promise<string | null> {
  if (!key) return null;
  try {
    return await ctx.blobs.getUrl(key);
  } catch {
    return null;
  }
}

const imageInput = z.object({
  dataBase64: z.string().min(1).max(14_000_000),
  mimeType: z.string().min(1).max(100),
});

/** Default budget categories from the agreed brief, created once as structure. */
const DEFAULT_CATEGORIES: Array<{ name: string; percent: number }> = [
  { name: "القاعة", percent: 30 },
  { name: "الحلويات والضيافة", percent: 15 },
  { name: "الفستان", percent: 12 },
  { name: "الجهاز", percent: 10 },
  { name: "التصوير والفيديو", percent: 8 },
  { name: "الديكور والزهور", percent: 8 },
  { name: "الموسيقى والفرقة", percent: 7 },
  { name: "الحنة والتصديرة", percent: 5 },
  { name: "مصاريف أخرى", percent: 5 },
];

async function ensureDefaults(ctx: Ctx) {
  const d = db(ctx);
  const cats = await d.select().from(schema.budgetCategories);
  if (cats.length === 0) {
    for (const [i, c] of DEFAULT_CATEGORIES.entries()) {
      await d
        .insert(schema.budgetCategories)
        .values({ name: c.name, percent: c.percent, sortOrder: i });
    }
  }
  const prof = await d.select().from(schema.profile);
  if (prof.length === 0) {
    await d.insert(schema.profile).values({ id: 1 });
  }
  const inv = await d.select().from(schema.invitation);
  if (inv.length === 0) {
    await d.insert(schema.invitation).values({ id: 1 });
  }
  const ord = await d.select().from(schema.dressOrder);
  if (ord.length === 0) {
    await d.insert(schema.dressOrder).values({ id: 1 });
  }
}

const profileShape = z.object({
  brideName: z.string(),
  groomName: z.string(),
  weddingDate: z.string(),
  wilaya: z.string(),
  totalBudget: z.number(),
  guestCount: z.number(),
  taste: z.string(),
});

const stateResponse = z.object({
  profile: profileShape,
  budgetCategories: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      percent: z.number(),
      spent: z.number(),
    }),
  ),
  expenses: z.array(
    z.object({
      id: z.number(),
      categoryId: z.number(),
      label: z.string(),
      amount: z.number(),
      spentOn: z.string(),
    }),
  ),
  dressOrderCost: z.number(),
  vendors: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      category: z.string(),
      wilaya: z.string(),
      priceLabel: z.string(),
      priceValue: z.number().nullable(),
      phone: z.string(),
      rating: z.number(),
      notes: z.string(),
      imageUrl: z.string().nullable(),
    }),
  ),
  tasks: z.array(
    z.object({
      id: z.number(),
      title: z.string(),
      phaseLabel: z.string(),
      dueDate: z.string(),
      done: z.boolean(),
    }),
  ),
  guests: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      side: z.string(),
      phone: z.string(),
      status: z.string(),
      tableNo: z.number().nullable(),
      companions: z.number(),
    }),
  ),
  inspiration: z.array(
    z.object({
      id: z.number(),
      title: z.string(),
      category: z.string(),
      note: z.string(),
      imageUrl: z.string().nullable(),
    }),
  ),
  trousseau: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      category: z.string(),
      bought: z.boolean(),
      price: z.number().nullable(),
      shop: z.string(),
    }),
  ),
  invitation: z.object({
    templateId: z.string(),
    colorTheme: z.string(),
    customText: z.string(),
    venue: z.string(),
  }),
  schedule: z.array(
    z.object({
      id: z.number(),
      timeLabel: z.string(),
      title: z.string(),
      note: z.string(),
    }),
  ),
  songs: z.array(
    z.object({
      id: z.number(),
      title: z.string(),
      artist: z.string(),
      genre: z.string(),
    }),
  ),
  henna: z.array(
    z.object({
      id: z.number(),
      title: z.string(),
      part: z.string(),
      done: z.boolean(),
      note: z.string(),
    }),
  ),
  album: z.array(
    z.object({ id: z.number(), caption: z.string(), imageUrl: z.string() }),
  ),
  dressFavorites: z.array(z.string()),
  ownDesigns: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      fabric: z.string(),
      cut: z.string(),
      embroidery: z.string(),
      description: z.string(),
      imageUrl: z.string().nullable(),
    }),
  ),
  dressOrder: z.object({
    designName: z.string(),
    cut: z.string(),
    fabric: z.string(),
    color: z.string(),
    bust: z.string(),
    waist: z.string(),
    hips: z.string(),
    height: z.string(),
    budget: z.number(),
    agreedPrice: z.number(),
    stage: z.number(),
    designerName: z.string(),
  }),
  dressMessages: z.array(
    z.object({ id: z.number(), sender: z.string(), body: z.string(), at: z.string() }),
  ),
  venuePhotos: z.record(z.string(), z.string()),
});

type State = z.infer<typeof stateResponse>;

async function loadState(ctx: Ctx): Promise<State> {
  await ensureDefaults(ctx);
  const d = db(ctx);
  const [prof] = await d.select().from(schema.profile);
  const cats = await d
    .select()
    .from(schema.budgetCategories)
    .orderBy(asc(schema.budgetCategories.sortOrder), asc(schema.budgetCategories.id));
  const exps = await d
    .select()
    .from(schema.expenses)
    .orderBy(desc(schema.expenses.id));
  const spentByCat = new Map<number, number>();
  for (const e of exps) {
    spentByCat.set(e.categoryId, (spentByCat.get(e.categoryId) ?? 0) + e.amount);
  }
  const vends = await d.select().from(schema.vendors).orderBy(desc(schema.vendors.id));
  const tsks = await d.select().from(schema.tasks).orderBy(asc(schema.tasks.id));
  const gsts = await d.select().from(schema.guests).orderBy(asc(schema.guests.id));
  const insp = await d.select().from(schema.inspiration).orderBy(desc(schema.inspiration.id));
  const tro = await d.select().from(schema.trousseauItems).orderBy(asc(schema.trousseauItems.id));
  const [inv] = await d.select().from(schema.invitation);
  const sched = await d
    .select()
    .from(schema.scheduleItems)
    .orderBy(asc(schema.scheduleItems.sortOrder), asc(schema.scheduleItems.id));
  const sngs = await d.select().from(schema.songs).orderBy(asc(schema.songs.id));
  const hen = await d.select().from(schema.hennaItems).orderBy(asc(schema.hennaItems.id));
  const alb = await d.select().from(schema.albumPhotos).orderBy(desc(schema.albumPhotos.id));
  const favs = await d.select().from(schema.dressFavorites);
  const designs = await d.select().from(schema.ownDesigns).orderBy(desc(schema.ownDesigns.id));
  const [ord] = await d.select().from(schema.dressOrder);
  const msgs = await d.select().from(schema.dressMessages).orderBy(asc(schema.dressMessages.id));
  const vphotos = await d.select().from(schema.venuePhotos);
  const venuePhotos: Record<string, string> = {};
  for (const vp of vphotos) {
    const url = await imageUrl(ctx, vp.imageBlobKey);
    if (url) venuePhotos[vp.venueName] = url;
  }

  const p = prof ?? {
    brideName: "", groomName: "", weddingDate: "", wilaya: "",
    totalBudget: 0, guestCount: 0, taste: "",
  };
  const o = ord ?? {
    designName: "", cut: "", fabric: "", color: "", bust: "", waist: "",
    hips: "", height: "", budget: 0, agreedPrice: 0, stage: 0, designerName: "",
  };

  return {
    profile: {
      brideName: p.brideName,
      groomName: p.groomName,
      weddingDate: p.weddingDate,
      wilaya: p.wilaya,
      totalBudget: p.totalBudget,
      guestCount: p.guestCount,
      taste: p.taste,
    },
    budgetCategories: cats.map((c) => ({
      id: c.id,
      name: c.name,
      percent: c.percent,
      spent: spentByCat.get(c.id) ?? 0,
    })),
    expenses: exps.map((e) => ({
      id: e.id, categoryId: e.categoryId, label: e.label,
      amount: e.amount, spentOn: e.spentOn,
    })),
    dressOrderCost: o.agreedPrice,
    vendors: await Promise.all(
      vends.map(async (v) => ({
        id: v.id, name: v.name, category: v.category, wilaya: v.wilaya,
        priceLabel: v.priceLabel, priceValue: v.priceValue, phone: v.phone,
        rating: v.rating, notes: v.notes,
        imageUrl: await imageUrl(ctx, v.imageBlobKey),
      })),
    ),
    tasks: tsks.map((t) => ({
      id: t.id, title: t.title, phaseLabel: t.phaseLabel,
      dueDate: t.dueDate, done: t.done === 1,
    })),
    guests: gsts.map((g) => ({
      id: g.id, name: g.name, side: g.side, phone: g.phone, status: g.status,
      tableNo: g.tableNo, companions: g.companions,
    })),
    inspiration: await Promise.all(
      insp.map(async (i) => ({
        id: i.id, title: i.title, category: i.category, note: i.note,
        imageUrl: await imageUrl(ctx, i.imageBlobKey),
      })),
    ),
    trousseau: tro.map((t) => ({
      id: t.id, name: t.name, category: t.category, bought: t.bought === 1,
      price: t.price, shop: t.shop,
    })),
    invitation: {
      templateId: inv?.templateId ?? "classic",
      colorTheme: inv?.colorTheme ?? "gold",
      customText: inv?.customText ?? "",
      venue: inv?.venue ?? "",
    },
    schedule: sched.map((s) => ({
      id: s.id, timeLabel: s.timeLabel, title: s.title, note: s.note,
    })),
    songs: sngs.map((s) => ({ id: s.id, title: s.title, artist: s.artist, genre: s.genre })),
    henna: hen.map((h) => ({
      id: h.id, title: h.title, part: h.part, done: h.done === 1, note: h.note,
    })),
    album: (
      await Promise.all(
        alb.map(async (a) => ({
          id: a.id, caption: a.caption,
          imageUrl: await imageUrl(ctx, a.imageBlobKey),
        })),
      )
    ).filter((a): a is { id: number; caption: string; imageUrl: string } => a.imageUrl !== null),
    dressFavorites: favs.map((f) => f.designKey),
    ownDesigns: await Promise.all(
      designs.map(async (x) => ({
        id: x.id, name: x.name, fabric: x.fabric, cut: x.cut,
        embroidery: x.embroidery, description: x.description,
        imageUrl: await imageUrl(ctx, x.imageBlobKey),
      })),
    ),
    dressOrder: {
      designName: o.designName, cut: o.cut, fabric: o.fabric, color: o.color,
      bust: o.bust, waist: o.waist, hips: o.hips, height: o.height,
      budget: o.budget, agreedPrice: o.agreedPrice, stage: o.stage,
      designerName: o.designerName,
    },
    dressMessages: msgs.map((m) => ({
      id: m.id, sender: m.sender, body: m.body, at: m.createdAt.toISOString(),
    })),
    venuePhotos,
  };
}

// ---------------------------------------------------------------------------
// Recommendation engine (deterministic, computed from the bride's own data)
// ---------------------------------------------------------------------------

const TROUSSEAU_REFERENCE: Record<string, string[]> = {
  "ملابس": ["فساتين سهرة", "عبايات", "ملابس نوم", "ملابس داخلية", "أحذية", "حقائب يد"],
  "مفروشات وشراشف": ["أطقم شراشف", "بطانيات", "مناشف", "ستائر", "مفارش طاولات"],
  "أواني المطبخ": ["طقم أواني طبخ", "طقم صحون", "أكواب وفناجين", "ملاعق وشوك", "صواني تقديم"],
  "أجهزة كهربائية": ["ثلاجة", "غسالة", "فرن", "خلاط كهربائي", "مكواة", "مكنسة كهربائية"],
  "عطور وتجميل": ["عطور", "مستحضرات عناية بالبشرة", "أدوات مكياج", "مجفف شعر"],
};

const SONG_SUGGESTIONS: Record<string, Array<{ title: string; artist: string }>> = {
  "راي": [
    { title: "عبد القادر", artist: "الشاب خالد" },
    { title: "ديدي", artist: "الشاب خالد" },
    { title: "عايشة", artist: "الشاب خالد" },
  ],
  "شعبي": [
    { title: "يا الرايح", artist: "دحمان الحراشي" },
    { title: "الحمام اللي ربيتو", artist: "الحاج امحمد العنقة" },
  ],
  "قبائلي": [
    { title: "أ فافا إينوفا", artist: "إيدير" },
    { title: "ثمورثيو", artist: "لونيس آيت منقلات" },
  ],
  "أندلسي": [
    { title: "نوبة الغريب (مقطوعات أندلسية)", artist: "فرقة أندلسية" },
    { title: "يا غصن النقا", artist: "تراث أندلسي" },
  ],
};

const VENDOR_CATEGORY_FOR: Array<{ budgetName: string; keywords: string[] }> = [
  { budgetName: "القاعة", keywords: ["قاعة", "قاعات"] },
  { budgetName: "الفستان", keywords: ["فستان", "فساتين", "مصممة"] },
  { budgetName: "الحلويات والضيافة", keywords: ["حلويات", "ضيافة", "كيك"] },
  { budgetName: "التصوير والفيديو", keywords: ["تصوير", "مصور", "فيديو"] },
  { budgetName: "الموسيقى والفرقة", keywords: ["موسيقى", "فرقة", "دي جي", "منشد"] },
  { budgetName: "الديكور والزهور", keywords: ["ديكور", "زهور", "ورد"] },
];

function addMonths(dateStr: string, months: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const TASK_PLAN: Array<{ title: string; months?: number; days?: number; phase: string }> = [
  { title: "حجز قاعة الحفل", months: -9, phase: "قبل ٩ أشهر" },
  { title: "اختيار الفستان أو بدء تصميمه", months: -8, phase: "قبل ٨ أشهر" },
  { title: "حجز المصور والفرقة الموسيقية", months: -7, phase: "قبل ٧ أشهر" },
  { title: "بدء شراء قطع الجهاز الكبيرة", months: -6, phase: "قبل ٦ أشهر" },
  { title: "اختيار الحلويات والديكور", months: -5, phase: "قبل ٥ أشهر" },
  { title: "إرسال الدعوات الأولى", months: -4, phase: "قبل ٤ أشهر" },
  { title: "البروفة الأولى للفستان", months: -3, phase: "قبل ٣ أشهر" },
  { title: "تأكيد القاعة والحلويات وعدد الضيوف", months: -2, phase: "قبل شهرين" },
  { title: "تجهيز مستلزمات الحنة والتصديرة", months: -1, phase: "قبل شهر" },
  { title: "البروفة الأخيرة للفستان", days: -14, phase: "قبل أسبوعين" },
  { title: "تأكيد أعداد الضيوف النهائية وتوزيع الطاولات", days: -7, phase: "قبل أسبوع" },
  { title: "ليلة الحنة", days: -2, phase: "قبل يومين" },
  { title: "التحضيرات الأخيرة والتصديرة", days: -1, phase: "قبل يوم" },
];

const recommendationsResponse = z.object({
  ready: z.boolean(),
  budgetPlan: z.array(
    z.object({ name: z.string(), percent: z.number(), amount: z.number(), note: z.string() }),
  ),
  vendorPicks: z.array(
    z.object({
      category: z.string(),
      vendorId: z.number(),
      vendorName: z.string(),
      wilaya: z.string(),
      rating: z.number(),
      priceLabel: z.string(),
      reason: z.string(),
    }),
  ),
  taskPlan: z.array(
    z.object({ title: z.string(), dueDate: z.string(), phase: z.string(), alreadyAdded: z.boolean() }),
  ),
  trousseauGaps: z.array(
    z.object({ category: z.string(), completion: z.number(), missing: z.array(z.string()) }),
  ),
  invitationTexts: z.array(z.object({ id: z.string(), title: z.string(), body: z.string() })),
  songSuggestions: z.array(
    z.object({ genre: z.string(), title: z.string(), artist: z.string(), alreadyAdded: z.boolean() }),
  ),
});

type Recommendations = z.infer<typeof recommendationsResponse>;

async function computeRecommendations(ctx: Ctx): Promise<Recommendations> {
  const s = await loadState(ctx);
  const p = s.profile;
  const ready = p.totalBudget > 0 || p.weddingDate !== "";

  // --- Budget plan: base shares re-weighted by guest count, normalised to 100.
  const base = new Map(DEFAULT_CATEGORIES.map((c) => [c.name, c.percent]));
  if (p.guestCount >= 400) {
    base.set("القاعة", (base.get("القاعة") ?? 0) + 4);
    base.set("الحلويات والضيافة", (base.get("الحلويات والضيافة") ?? 0) + 3);
    base.set("الفستان", (base.get("الفستان") ?? 0) - 3);
    base.set("الديكور والزهور", (base.get("الديكور والزهور") ?? 0) - 2);
    base.set("مصاريف أخرى", (base.get("مصاريف أخرى") ?? 0) - 2);
  } else if (p.guestCount > 0 && p.guestCount <= 150) {
    base.set("القاعة", (base.get("القاعة") ?? 0) - 3);
    base.set("الفستان", (base.get("الفستان") ?? 0) + 2);
    base.set("التصوير والفيديو", (base.get("التصوير والفيديو") ?? 0) + 1);
  }
  const totalPct = [...base.values()].reduce((a, b) => a + b, 0) || 100;
  const budgetPlan = DEFAULT_CATEGORIES.map((c) => {
    const pct = Math.round((((base.get(c.name) ?? c.percent) / totalPct) * 100) * 10) / 10;
    const amount = Math.round((p.totalBudget * pct) / 100);
    let note = "";
    if (c.name === "الحلويات والضيافة" && p.guestCount > 0 && amount > 0) {
      note = `نحو ${Math.round(amount / p.guestCount).toLocaleString("fr-DZ")} دج للضيف الواحد`;
    }
    if (c.name === "القاعة" && p.guestCount >= 400) {
      note = "رُفعت حصة القاعة لأن عدد الضيوف كبير";
    }
    return { name: c.name, percent: pct, amount, note };
  });
  const amountFor = (name: string) =>
    budgetPlan.find((b) => b.name === name)?.amount ?? 0;

  // --- Vendor picks: bride's own vendors, same wilaya first, rating, budget fit.
  const vendorPicks: Recommendations["vendorPicks"] = [];
  for (const mapping of VENDOR_CATEGORY_FOR) {
    const share = amountFor(mapping.budgetName);
    const candidates = s.vendors
      .filter((v) => mapping.keywords.some((k) => v.category.includes(k)))
      .sort((a, b) => {
        const aw = p.wilaya && a.wilaya === p.wilaya ? 0 : 1;
        const bw = p.wilaya && b.wilaya === p.wilaya ? 0 : 1;
        if (aw !== bw) return aw - bw;
        return b.rating - a.rating;
      });
    for (const v of candidates.slice(0, 2)) {
      const fits = v.priceValue !== null && share > 0 ? v.priceValue <= share : null;
      vendorPicks.push({
        category: mapping.budgetName,
        vendorId: v.id,
        vendorName: v.name,
        wilaya: v.wilaya,
        rating: v.rating,
        priceLabel: v.priceLabel,
        reason:
          (p.wilaya && v.wilaya === p.wilaya ? "في ولايتك" : "من دليلك") +
          (v.rating > 0 ? ` · تقييمك ${v.rating}/5` : "") +
          (fits === true ? " · سعره ضمن حصة البند" : fits === false ? " · سعره أعلى من حصة البند" : ""),
      });
    }
  }

  // --- Task plan from the wedding date.
  const existingTitles = new Set(s.tasks.map((t) => t.title));
  const taskPlan = p.weddingDate
    ? TASK_PLAN.map((t) => ({
        title: t.title,
        dueDate:
          t.months !== undefined
            ? addMonths(p.weddingDate, t.months)
            : addDays(p.weddingDate, t.days ?? 0),
        phase: t.phase,
        alreadyAdded: existingTitles.has(t.title),
      }))
    : [];

  // --- Trousseau gaps vs the reference checklist.
  const trousseauGaps: Recommendations["trousseauGaps"] = Object.entries(
    TROUSSEAU_REFERENCE,
  ).map(([category, refItems]) => {
    const mine = s.trousseau.filter((t) => t.category === category);
    const missing = refItems.filter((r) => !mine.some((m) => m.name === r));
    const boughtRef = refItems.filter((r) =>
      mine.some((m) => m.name === r && m.bought),
    ).length;
    const completion =
      refItems.length === 0
        ? 0
        : Math.round((boughtRef / refItems.length) * 100);
    return { category, completion, missing };
  });

  // --- Invitation texts (authored templates, filled with her details).
  const names =
    p.brideName && p.groomName
      ? `${p.brideName} و ${p.groomName}`
      : "العروسين";
  const dateLine = p.weddingDate ? `يوم ${p.weddingDate}` : "قريباً";
  const invitationTexts = [
    {
      id: "classic",
      title: "كلاسيكية فاخرة",
      body: `بسم الله الرحمن الرحيم\nبكل الفرح والسرور، تتشرف عائلتا ${names} بدعوتكم لحضور حفل زفافهما ${dateLine}.\nحضوركم يزيد فرحتنا بهاءً، والدعوة عامة للأحبة والأصدقاء.`,
    },
    {
      id: "warm",
      title: "دافئة وقصيرة",
      body: `فرحتنا تكتمل بكم!\nندعوكم لمشاركتنا أجمل أيامنا: زفاف ${names} ${dateLine}.\nننتظركم بكل حب.`,
    },
    {
      id: "poetic",
      title: "شاعرية",
      body: `على أوتار الفرح تُعزف أجمل الحكايات…\nحكايتنا تبدأ ${dateLine}، ويشرفنا أن تكونوا شهوداً على أول فصولها: زفاف ${names}.`,
    },
  ];

  // --- Song suggestions by taste.
  const tastes = p.taste
    ? p.taste.split(",").map((t) => t.trim()).filter(Boolean)
    : Object.keys(SONG_SUGGESTIONS);
  const existingSongs = new Set(s.songs.map((x) => x.title));
  const songSuggestions: Recommendations["songSuggestions"] = [];
  for (const genre of tastes) {
    for (const song of SONG_SUGGESTIONS[genre] ?? []) {
      songSuggestions.push({
        genre,
        title: song.title,
        artist: song.artist,
        alreadyAdded: existingSongs.has(song.title),
      });
    }
  }

  return { ready, budgetPlan, vendorPicks, taskPlan, trousseauGaps, invitationTexts, songSuggestions };
}

// ---------------------------------------------------------------------------
// Admin helpers
// ---------------------------------------------------------------------------

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const adminStatsResponse = z.object({
  visitorsToday: z.number(),
  visitorsWeek: z.number(),
  visitorsMonth: z.number(),
  visitorsTotal: z.number(),
  topSections: z.array(z.object({ label: z.string(), count: z.number() })),
  topFeatures: z.array(z.object({ label: z.string(), count: z.number() })),
  registeredBrides: z.array(
    z.object({ name: z.string(), wilaya: z.string(), at: z.string() }),
  ),
  topVendors: z.array(z.object({ label: z.string(), views: z.number(), orders: z.number() })),
  topDresses: z.array(z.object({ label: z.string(), views: z.number(), orders: z.number() })),
  feed: z.array(z.object({ text: z.string(), at: z.string() })),
});

type AdminStats = z.infer<typeof adminStatsResponse>;

const SECTION_LABELS: Record<string, string> = {
  home: "الرئيسية",
  budget: "الميزانية",
  tasks: "المهام",
  guests: "الضيوف",
  vendors: "المورّدون",
  inspiration: "دفتر الإلهام",
  trousseau: "الجهاز",
  invitation: "بطاقات الدعوة",
  schedule: "جدول يوم العرس",
  songs: "أغاني الفرقة",
  henna: "الحنة والتصديرة",
  album: "ألبوم الصور",
  designer: "مصمم الأزياء",
  recommendations: "توصيات ذكية",
  settings: "الإعدادات",
};

async function computeAdminStats(ctx: Ctx): Promise<AdminStats> {
  const d = db(ctx);
  const events = await d
    .select()
    .from(schema.analyticsEvents)
    .orderBy(desc(schema.analyticsEvents.id))
    .limit(5000);
  const now = Date.now();
  const dayMs = 24 * 3600 * 1000;
  const visitorsIn = (ms: number) =>
    new Set(
      events.filter((e) => now - e.createdAt.getTime() <= ms).map((e) => e.visitorId),
    ).size;

  const countBy = (rows: typeof events, key: (e: (typeof events)[number]) => string) => {
    const map = new Map<string, number>();
    for (const e of rows) map.set(key(e), (map.get(key(e)) ?? 0) + 1);
    return [...map.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);
  };

  const topSections = countBy(
    events.filter((e) => e.eventType === "section"),
    (e) => SECTION_LABELS[e.section] ?? e.section,
  ).slice(0, 8);
  const topFeatures = countBy(
    events.filter((e) => e.eventType === "feature"),
    (e) => e.label,
  ).slice(0, 8);

  const regs = new Map<string, { name: string; wilaya: string; at: string }>();
  for (const e of events) {
    if (e.eventType === "register" && !regs.has(e.visitorId)) {
      regs.set(e.visitorId, {
        name: e.label,
        wilaya: e.wilaya,
        at: e.createdAt.toISOString(),
      });
    }
  }

  const ranked = (section: string) => {
    const map = new Map<string, { views: number; orders: number }>();
    for (const e of events) {
      if (e.section !== section) continue;
      if (e.eventType !== "view" && e.eventType !== "order") continue;
      const cur = map.get(e.label) ?? { views: 0, orders: 0 };
      if (e.eventType === "view") cur.views += 1;
      else cur.orders += 1;
      map.set(e.label, cur);
    }
    return [...map.entries()]
      .map(([label, v]) => ({ label, views: v.views, orders: v.orders }))
      .sort((a, b) => b.views + b.orders * 2 - (a.views + a.orders * 2))
      .slice(0, 6);
  };

  const feed = events.slice(0, 30).map((e) => {
    const who = e.wilaya ? `زائرة من ${e.wilaya}` : "زائرة";
    let text = "";
    if (e.eventType === "visit") text = `${who} فتحت التطبيق`;
    else if (e.eventType === "section")
      text = `${who} زارت قسم ${SECTION_LABELS[e.section] ?? e.section}`;
    else if (e.eventType === "feature") text = `${who} استخدمت: ${e.label}`;
    else if (e.eventType === "view")
      text = `${who} شاهدت «${e.label}» في ${SECTION_LABELS[e.section] ?? e.section}`;
    else if (e.eventType === "order") text = `${who} طلبت «${e.label}»`;
    else if (e.eventType === "register") text = `عروس جديدة سجّلت ملفها${e.wilaya ? ` من ${e.wilaya}` : ""}`;
    else text = `${who} — ${e.label}`;
    return { text, at: e.createdAt.toISOString() };
  });

  return {
    visitorsToday: visitorsIn(dayMs),
    visitorsWeek: visitorsIn(7 * dayMs),
    visitorsMonth: visitorsIn(30 * dayMs),
    visitorsTotal: new Set(events.map((e) => e.visitorId)).size,
    topSections,
    topFeatures,
    registeredBrides: [...regs.values()],
    topVendors: ranked("vendors"),
    topDresses: ranked("designer"),
    feed,
  };
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

const idRequest = z.object({ id: z.number().int().positive() });

export const Actions = {
  getState: defineAction({
    description: "Returns the bride's full wedding plan state: profile, budget, vendors, tasks, guests, trousseau, and every other section.",
    request: z.object({}),
    response: stateResponse,
    handler: async (ctx): Promise<State> => loadState(ctx),
  }),

  saveProfile: defineAction({
    description: "Saves the bride profile: names, wedding date, wilaya, total budget in DZD, guest count, and music taste.",
    request: z.object({
      brideName: z.string().trim().max(80),
      groomName: z.string().trim().max(80),
      weddingDate: z.string().max(10),
      wilaya: z.string().trim().max(60),
      totalBudget: z.number().int().min(0).max(1_000_000_000),
      guestCount: z.number().int().min(0).max(100_000),
      taste: z.string().trim().max(200),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await ensureDefaults(ctx);
      await db(ctx)
        .update(schema.profile)
        .set({
          brideName: args.brideName,
          groomName: args.groomName,
          weddingDate: args.weddingDate,
          wilaya: args.wilaya,
          totalBudget: args.totalBudget,
          guestCount: args.guestCount,
          taste: args.taste,
        })
        .where(eq(schema.profile.id, 1));
      ctx.invalidateQueries();
      return OK;
    },
  }),

  // ----- Budget -----------------------------------------------------------
  addBudgetCategory: defineAction({
    description: "Adds a custom budget category with its share percent of the total budget.",
    request: z.object({
      name: z.string().trim().min(1).max(60),
      percent: z.number().min(0).max(100),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await ensureDefaults(ctx);
      const cats = await db(ctx).select().from(schema.budgetCategories);
      await db(ctx).insert(schema.budgetCategories).values({
        name: args.name,
        percent: args.percent,
        sortOrder: cats.length,
      });
      ctx.invalidateQueries();
      return OK;
    },
  }),

  setBudgetPercents: defineAction({
    description: "Applies a full budget distribution: sets each named category's percent (used by the smart recommendations apply button).",
    request: z.object({
      items: z.array(
        z.object({ name: z.string().min(1).max(60), percent: z.number().min(0).max(100) }),
      ).max(30),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await ensureDefaults(ctx);
      const d = db(ctx);
      const cats = await d.select().from(schema.budgetCategories);
      for (const item of args.items) {
        const existing = cats.find((c) => c.name === item.name);
        if (existing) {
          await d
            .update(schema.budgetCategories)
            .set({ percent: item.percent })
            .where(eq(schema.budgetCategories.id, existing.id));
        } else {
          await d.insert(schema.budgetCategories).values({
            name: item.name,
            percent: item.percent,
            sortOrder: cats.length,
          });
        }
      }
      ctx.invalidateQueries();
      return OK;
    },
  }),

  deleteBudgetCategory: defineAction({
    description: "Deletes a budget category and its expenses.",
    request: idRequest,
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      const d = db(ctx);
      await d.delete(schema.expenses).where(eq(schema.expenses.categoryId, args.id));
      await d.delete(schema.budgetCategories).where(eq(schema.budgetCategories.id, args.id));
      ctx.invalidateQueries();
      return OK;
    },
  }),

  addExpense: defineAction({
    description: "Records an expense in DZD against a budget category.",
    request: z.object({
      categoryId: z.number().int().positive(),
      label: z.string().trim().min(1).max(120),
      amount: z.number().int().min(1).max(1_000_000_000),
      spentOn: z.string().max(10),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await db(ctx).insert(schema.expenses).values({
        categoryId: args.categoryId,
        label: args.label,
        amount: args.amount,
        spentOn: args.spentOn,
      });
      ctx.invalidateQueries();
      return OK;
    },
  }),

  deleteExpense: defineAction({
    description: "Deletes one recorded expense.",
    request: idRequest,
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await db(ctx).delete(schema.expenses).where(eq(schema.expenses.id, args.id));
      ctx.invalidateQueries();
      return OK;
    },
  }),

  // ----- Vendors ----------------------------------------------------------
  saveVendor: defineAction({
    description: "Creates or updates a vendor in the bride's own directory (name, category, wilaya, price, phone, her rating, optional photo).",
    request: z.object({
      id: z.number().int().positive().optional(),
      name: z.string().trim().min(1).max(120),
      category: z.string().trim().max(60),
      wilaya: z.string().trim().max(60),
      priceLabel: z.string().trim().max(120),
      priceValue: z.number().int().min(0).max(1_000_000_000).nullable(),
      phone: z.string().trim().max(30),
      rating: z.number().int().min(0).max(5),
      notes: z.string().trim().max(500),
      image: imageInput.optional(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      const d = db(ctx);
      let imageBlobKey: string | undefined;
      if (args.image) {
        imageBlobKey = await putImage(ctx, "vendors", args.image.dataBase64, args.image.mimeType);
      }
      const values = {
        name: args.name,
        category: args.category,
        wilaya: args.wilaya,
        priceLabel: args.priceLabel,
        priceValue: args.priceValue,
        phone: args.phone,
        rating: args.rating,
        notes: args.notes,
        ...(imageBlobKey ? { imageBlobKey } : {}),
      };
      if (args.id) {
        await d.update(schema.vendors).set(values).where(eq(schema.vendors.id, args.id));
      } else {
        await d.insert(schema.vendors).values(values);
      }
      ctx.invalidateQueries();
      return OK;
    },
  }),

  deleteVendor: defineAction({
    description: "Deletes a vendor from the directory.",
    request: idRequest,
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await db(ctx).delete(schema.vendors).where(eq(schema.vendors.id, args.id));
      ctx.invalidateQueries();
      return OK;
    },
  }),

  // ----- Tasks ------------------------------------------------------------
  addTask: defineAction({
    description: "Adds a wedding preparation task with an optional phase label and due date.",
    request: z.object({
      title: z.string().trim().min(1).max(160),
      phaseLabel: z.string().trim().max(60),
      dueDate: z.string().max(10),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await db(ctx).insert(schema.tasks).values({
        title: args.title,
        phaseLabel: args.phaseLabel,
        dueDate: args.dueDate,
      });
      ctx.invalidateQueries();
      return OK;
    },
  }),

  addTasksBulk: defineAction({
    description: "Adds several tasks at once (used when applying the recommended dated task plan); titles that already exist are skipped.",
    request: z.object({
      items: z.array(
        z.object({
          title: z.string().trim().min(1).max(160),
          phaseLabel: z.string().trim().max(60),
          dueDate: z.string().max(10),
        }),
      ).max(40),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      const d = db(ctx);
      const existing = new Set((await d.select().from(schema.tasks)).map((t) => t.title));
      for (const item of args.items) {
        if (existing.has(item.title)) continue;
        await d.insert(schema.tasks).values({
          title: item.title,
          phaseLabel: item.phaseLabel,
          dueDate: item.dueDate,
        });
      }
      ctx.invalidateQueries();
      return OK;
    },
  }),

  toggleTask: defineAction({
    description: "Marks a task done or not done.",
    request: z.object({ id: z.number().int().positive(), done: z.boolean() }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await db(ctx)
        .update(schema.tasks)
        .set({ done: args.done ? 1 : 0 })
        .where(eq(schema.tasks.id, args.id));
      ctx.invalidateQueries();
      return OK;
    },
  }),

  deleteTask: defineAction({
    description: "Deletes a task.",
    request: idRequest,
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await db(ctx).delete(schema.tasks).where(eq(schema.tasks.id, args.id));
      ctx.invalidateQueries();
      return OK;
    },
  }),

  // ----- Guests -----------------------------------------------------------
  saveGuest: defineAction({
    description: "Creates or updates a guest: name, side, phone, RSVP status, table number, companions.",
    request: z.object({
      id: z.number().int().positive().optional(),
      name: z.string().trim().min(1).max(120),
      side: z.enum(["bride", "groom", "shared"]),
      phone: z.string().trim().max(30),
      status: z.enum(["invited", "confirmed", "declined"]),
      tableNo: z.number().int().min(1).max(500).nullable(),
      companions: z.number().int().min(0).max(50),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      const d = db(ctx);
      const values = {
        name: args.name,
        side: args.side,
        phone: args.phone,
        status: args.status,
        tableNo: args.tableNo,
        companions: args.companions,
      };
      if (args.id) {
        await d.update(schema.guests).set(values).where(eq(schema.guests.id, args.id));
      } else {
        await d.insert(schema.guests).values(values);
      }
      ctx.invalidateQueries();
      return OK;
    },
  }),

  deleteGuest: defineAction({
    description: "Deletes a guest.",
    request: idRequest,
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await db(ctx).delete(schema.guests).where(eq(schema.guests.id, args.id));
      ctx.invalidateQueries();
      return OK;
    },
  }),

  // ----- Inspiration ------------------------------------------------------
  addInspiration: defineAction({
    description: "Adds an inspiration entry (title, category, note, optional uploaded photo) to the notebook.",
    request: z.object({
      title: z.string().trim().min(1).max(120),
      category: z.string().trim().max(60),
      note: z.string().trim().max(500),
      image: imageInput.optional(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      let imageBlobKey: string | null = null;
      if (args.image) {
        imageBlobKey = await putImage(ctx, "inspiration", args.image.dataBase64, args.image.mimeType);
      }
      await db(ctx).insert(schema.inspiration).values({
        title: args.title,
        category: args.category,
        note: args.note,
        imageBlobKey,
      });
      ctx.invalidateQueries();
      return OK;
    },
  }),

  deleteInspiration: defineAction({
    description: "Deletes an inspiration entry.",
    request: idRequest,
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await db(ctx).delete(schema.inspiration).where(eq(schema.inspiration.id, args.id));
      ctx.invalidateQueries();
      return OK;
    },
  }),

  // ----- Trousseau ----------------------------------------------------------
  saveTrousseauItem: defineAction({
    description: "Creates or updates a trousseau item: name, category, bought flag, price in DZD, and shop.",
    request: z.object({
      id: z.number().int().positive().optional(),
      name: z.string().trim().min(1).max(120),
      category: z.string().trim().max(60),
      bought: z.boolean(),
      price: z.number().int().min(0).max(1_000_000_000).nullable(),
      shop: z.string().trim().max(120),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      const d = db(ctx);
      const values = {
        name: args.name,
        category: args.category,
        bought: args.bought ? 1 : 0,
        price: args.price,
        shop: args.shop,
      };
      if (args.id) {
        await d.update(schema.trousseauItems).set(values).where(eq(schema.trousseauItems.id, args.id));
      } else {
        await d.insert(schema.trousseauItems).values(values);
      }
      ctx.invalidateQueries();
      return OK;
    },
  }),

  addTrousseauItemsBulk: defineAction({
    description: "Adds suggested trousseau items by name and category; names that already exist in the category are skipped.",
    request: z.object({
      items: z.array(
        z.object({ name: z.string().trim().min(1).max(120), category: z.string().trim().max(60) }),
      ).max(60),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      const d = db(ctx);
      const existing = new Set(
        (await d.select().from(schema.trousseauItems)).map((t) => `${t.category}::${t.name}`),
      );
      for (const item of args.items) {
        if (existing.has(`${item.category}::${item.name}`)) continue;
        await d.insert(schema.trousseauItems).values({
          name: item.name,
          category: item.category,
          bought: 0,
          price: null,
          shop: "",
        });
      }
      ctx.invalidateQueries();
      return OK;
    },
  }),

  deleteTrousseauItem: defineAction({
    description: "Deletes a trousseau item.",
    request: idRequest,
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await db(ctx).delete(schema.trousseauItems).where(eq(schema.trousseauItems.id, args.id));
      ctx.invalidateQueries();
      return OK;
    },
  }),

  // ----- Invitation ---------------------------------------------------------
  saveInvitation: defineAction({
    description: "Saves the invitation card design: template, color theme, custom text, and venue.",
    request: z.object({
      templateId: z.string().trim().max(40),
      colorTheme: z.string().trim().max(40),
      customText: z.string().trim().max(1000),
      venue: z.string().trim().max(160),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await ensureDefaults(ctx);
      await db(ctx)
        .update(schema.invitation)
        .set({
          templateId: args.templateId,
          colorTheme: args.colorTheme,
          customText: args.customText,
          venue: args.venue,
          updatedAt: new Date(),
        })
        .where(eq(schema.invitation.id, 1));
      ctx.invalidateQueries();
      return OK;
    },
  }),

  // ----- Wedding-day schedule ------------------------------------------------
  saveScheduleItem: defineAction({
    description: "Creates or updates a wedding-day schedule step (time label, title, note).",
    request: z.object({
      id: z.number().int().positive().optional(),
      timeLabel: z.string().trim().max(20),
      title: z.string().trim().min(1).max(160),
      note: z.string().trim().max(300),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      const d = db(ctx);
      if (args.id) {
        await d
          .update(schema.scheduleItems)
          .set({ timeLabel: args.timeLabel, title: args.title, note: args.note })
          .where(eq(schema.scheduleItems.id, args.id));
      } else {
        const rows = await d.select().from(schema.scheduleItems);
        await d.insert(schema.scheduleItems).values({
          timeLabel: args.timeLabel,
          title: args.title,
          note: args.note,
          sortOrder: rows.length,
        });
      }
      ctx.invalidateQueries();
      return OK;
    },
  }),

  addScheduleItemsBulk: defineAction({
    description: "Adds the suggested wedding-day timeline steps at once (only when the schedule is empty).",
    request: z.object({
      items: z.array(
        z.object({
          timeLabel: z.string().trim().max(20),
          title: z.string().trim().min(1).max(160),
          note: z.string().trim().max(300),
        }),
      ).max(30),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      const d = db(ctx);
      const existing = await d.select().from(schema.scheduleItems);
      if (existing.length > 0) return OK;
      for (const [i, item] of args.items.entries()) {
        await d.insert(schema.scheduleItems).values({ ...item, sortOrder: i });
      }
      ctx.invalidateQueries();
      return OK;
    },
  }),

  deleteScheduleItem: defineAction({
    description: "Deletes a wedding-day schedule step.",
    request: idRequest,
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await db(ctx).delete(schema.scheduleItems).where(eq(schema.scheduleItems.id, args.id));
      ctx.invalidateQueries();
      return OK;
    },
  }),

  // ----- Songs ----------------------------------------------------------------
  addSong: defineAction({
    description: "Adds a song to the band playlist (title, artist, genre).",
    request: z.object({
      title: z.string().trim().min(1).max(160),
      artist: z.string().trim().max(120),
      genre: z.string().trim().max(40),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await db(ctx).insert(schema.songs).values({
        title: args.title,
        artist: args.artist,
        genre: args.genre,
      });
      ctx.invalidateQueries();
      return OK;
    },
  }),

  deleteSong: defineAction({
    description: "Removes a song from the playlist.",
    request: idRequest,
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await db(ctx).delete(schema.songs).where(eq(schema.songs.id, args.id));
      ctx.invalidateQueries();
      return OK;
    },
  }),

  // ----- Henna & tasdira -------------------------------------------------------
  saveHennaItem: defineAction({
    description: "Creates or updates a henna/tasdira checklist item.",
    request: z.object({
      id: z.number().int().positive().optional(),
      title: z.string().trim().min(1).max(160),
      part: z.enum(["henna", "tasdira"]),
      done: z.boolean(),
      note: z.string().trim().max(300),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      const d = db(ctx);
      const values = {
        title: args.title,
        part: args.part,
        done: args.done ? 1 : 0,
        note: args.note,
      };
      if (args.id) {
        await d.update(schema.hennaItems).set(values).where(eq(schema.hennaItems.id, args.id));
      } else {
        await d.insert(schema.hennaItems).values(values);
      }
      ctx.invalidateQueries();
      return OK;
    },
  }),

  addHennaItemsBulk: defineAction({
    description: "Adds suggested henna/tasdira checklist items; existing titles are skipped.",
    request: z.object({
      items: z.array(
        z.object({
          title: z.string().trim().min(1).max(160),
          part: z.enum(["henna", "tasdira"]),
          note: z.string().trim().max(300),
        }),
      ).max(40),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      const d = db(ctx);
      const existing = new Set((await d.select().from(schema.hennaItems)).map((h) => h.title));
      for (const item of args.items) {
        if (existing.has(item.title)) continue;
        await d.insert(schema.hennaItems).values({ ...item, done: 0 });
      }
      ctx.invalidateQueries();
      return OK;
    },
  }),

  deleteHennaItem: defineAction({
    description: "Deletes a henna/tasdira checklist item.",
    request: idRequest,
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await db(ctx).delete(schema.hennaItems).where(eq(schema.hennaItems.id, args.id));
      ctx.invalidateQueries();
      return OK;
    },
  }),

  // ----- Album ------------------------------------------------------------------
  addAlbumPhoto: defineAction({
    description: "Adds an uploaded photo to the wedding album with an optional caption.",
    request: z.object({
      caption: z.string().trim().max(200),
      image: imageInput,
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      const key = await putImage(ctx, "album", args.image.dataBase64, args.image.mimeType);
      await db(ctx).insert(schema.albumPhotos).values({
        caption: args.caption,
        imageBlobKey: key,
      });
      ctx.invalidateQueries();
      return OK;
    },
  }),

  deleteAlbumPhoto: defineAction({
    description: "Deletes a photo from the wedding album.",
    request: idRequest,
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await db(ctx).delete(schema.albumPhotos).where(eq(schema.albumPhotos.id, args.id));
      ctx.invalidateQueries();
      return OK;
    },
  }),

  // ----- Fashion designer ---------------------------------------------------------
  toggleDressFavorite: defineAction({
    description: "Toggles a gallery design in the bride's favorites.",
    request: z.object({ designKey: z.string().trim().min(1).max(80) }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      const d = db(ctx);
      const existing = await d
        .select()
        .from(schema.dressFavorites)
        .where(eq(schema.dressFavorites.designKey, args.designKey));
      if (existing.length > 0) {
        await d
          .delete(schema.dressFavorites)
          .where(eq(schema.dressFavorites.designKey, args.designKey));
      } else {
        await d.insert(schema.dressFavorites).values({ designKey: args.designKey });
      }
      ctx.invalidateQueries();
      return OK;
    },
  }),

  saveOwnDesign: defineAction({
    description: "Adds one of the owner's own designs to the «تصاميم بشرى» gallery (name, fabric, cut, embroidery, description, optional photo).",
    request: z.object({
      name: z.string().trim().min(1).max(120),
      fabric: z.string().trim().max(200),
      cut: z.string().trim().max(200),
      embroidery: z.string().trim().max(200),
      description: z.string().trim().max(600),
      image: imageInput.optional(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      let imageBlobKey: string | null = null;
      if (args.image) {
        imageBlobKey = await putImage(ctx, "own-designs", args.image.dataBase64, args.image.mimeType);
      }
      await db(ctx).insert(schema.ownDesigns).values({
        name: args.name,
        fabric: args.fabric,
        cut: args.cut,
        embroidery: args.embroidery,
        description: args.description,
        imageBlobKey,
      });
      ctx.invalidateQueries();
      return OK;
    },
  }),

  deleteOwnDesign: defineAction({
    description: "Deletes one of the owner's own designs from her gallery.",
    request: idRequest,
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await db(ctx).delete(schema.ownDesigns).where(eq(schema.ownDesigns.id, args.id));
      ctx.invalidateQueries();
      return OK;
    },
  }),

  saveDressOrder: defineAction({
    description: "Saves the custom dress order: design, cut, fabric, color, measurements, budget, agreed price (counted in the dress budget line), production stage, designer name.",
    request: z.object({
      designName: z.string().trim().max(120),
      cut: z.string().trim().max(120),
      fabric: z.string().trim().max(120),
      color: z.string().trim().max(60),
      bust: z.string().trim().max(20),
      waist: z.string().trim().max(20),
      hips: z.string().trim().max(20),
      height: z.string().trim().max(20),
      budget: z.number().int().min(0).max(1_000_000_000),
      agreedPrice: z.number().int().min(0).max(1_000_000_000),
      stage: z.number().int().min(0).max(5),
      designerName: z.string().trim().max(120),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await ensureDefaults(ctx);
      await db(ctx)
        .update(schema.dressOrder)
        .set({ ...args, updatedAt: new Date() })
        .where(eq(schema.dressOrder.id, 1));
      ctx.invalidateQueries();
      return OK;
    },
  }),

  addDressMessage: defineAction({
    description: "Records a message in the designer-section thread (sender: bride or designer).",
    request: z.object({
      sender: z.enum(["bride", "designer"]),
      body: z.string().trim().min(1).max(1000),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await db(ctx).insert(schema.dressMessages).values({
        sender: args.sender,
        body: args.body,
      });
      ctx.invalidateQueries();
      return OK;
    },
  }),

  // ----- Recommendations ---------------------------------------------------------
  getRecommendations: defineAction({
    description: "Computes smart recommendations from the bride's own data: budget distribution, vendor picks, dated task plan, trousseau gaps, invitation texts, and song suggestions.",
    request: z.object({}),
    response: recommendationsResponse,
    handler: async (ctx): Promise<Recommendations> => computeRecommendations(ctx),
  }),

  aiAdvice: defineAction({
    description: "Generates one short personalized Arabic tip for the bride from her profile and progress, using model inference; returns null when unavailable.",
    request: z.object({}),
    response: z.object({ tip: z.string().nullable() }),
    async handler(ctx) {
      try {
        const s = await loadState(ctx);
        const recs = await computeRecommendations(ctx);
        const p = s.profile;
        const spent = s.budgetCategories.reduce((a, c) => a + c.spent, 0) + s.dressOrderCost;
        const tasksDone = s.tasks.filter((t) => t.done).length;
        const trousseauBought = s.trousseau.filter((t) => t.bought).length;
        const summary = [
          `الولاية: ${p.wilaya || "غير محددة"}`,
          `تاريخ العرس: ${p.weddingDate || "غير محدد"}`,
          `الميزانية الكلية: ${p.totalBudget} دج، المصروف حتى الآن: ${spent} دج`,
          `عدد الضيوف المتوقع: ${p.guestCount}`,
          `المهام المنجزة: ${tasksDone} من ${s.tasks.length}`,
          `قطع الجهاز المشتراة: ${trousseauBought} من ${s.trousseau.length}`,
          `أقسام الميزانية المتجاوزة: ${recs.budgetPlan
            .filter((b) => {
              const cat = s.budgetCategories.find((c) => c.name === b.name);
              return cat && cat.spent > b.amount && b.amount > 0;
            })
            .map((b) => b.name)
            .join("، ") || "لا شيء"}`,
        ].join("\n");
        const result = await ctx.inference.complete(
          `أنت مستشارة أعراس جزائرية خبيرة. بناءً على بيانات العروس التالية، اكتبي نصيحة واحدة قصيرة وعملية ودافئة بالعربية (جملتان كحد أقصى)، تركّز على أهم خطوة تالية تستحق انتباهها الآن. لا تذكري أنك ذكاء اصطناعي.\n\n${summary}`,
          { schema: z.object({ tip: z.string().min(1).max(400) }) },
        );
        return { tip: result.tip };
      } catch {
        return { tip: null };
      }
    },
  }),

  // ----- Analytics & admin ---------------------------------------------------------
  trackEvent: defineAction({
    description: "Records one anonymous usage event (visitor id, event kind, section/feature label, optional wilaya) for the admin statistics. Never carries plan content.",
    request: z.object({
      visitorId: z.string().trim().min(4).max(80),
      eventType: z.enum(["visit", "section", "feature", "view", "order", "register"]),
      section: z.string().trim().max(40),
      label: z.string().trim().max(160),
      wilaya: z.string().trim().max(60),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      await db(ctx).insert(schema.analyticsEvents).values({
        visitorId: args.visitorId,
        eventType: args.eventType,
        section: args.section,
        label: args.label,
        wilaya: args.wilaya,
      });
      return OK;
    },
  }),

  adminStatus: defineAction({
    description: "Reports whether the admin PIN has been set yet.",
    request: z.object({}),
    response: z.object({ pinSet: z.boolean() }),
    async handler(ctx) {
      const rows = await db(ctx).select().from(schema.adminConfig);
      const row = rows[0];
      return { pinSet: !!row && row.pinHash !== "" };
    },
  }),

  setAdminPin: defineAction({
    description: "Sets the admin PIN the first time (fails if one is already set).",
    request: z.object({ pin: z.string().trim().min(4).max(12) }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      const d = db(ctx);
      const rows = await d.select().from(schema.adminConfig);
      const row = rows[0];
      if (row && row.pinHash !== "") {
        throw new Error("رمز المدير محدد مسبقاً");
      }
      const pinHash = await sha256Hex(args.pin);
      if (row) {
        await d.update(schema.adminConfig).set({ pinHash }).where(eq(schema.adminConfig.id, 1));
      } else {
        await d.insert(schema.adminConfig).values({ id: 1, pinHash });
      }
      return OK;
    },
  }),

  getAdminStats: defineAction({
    description: "Verifies the admin PIN and returns the anonymous usage dashboard: visitor counts, top sections/features, registered brides, top vendors/dresses, and the anonymous activity feed.",
    request: z.object({ pin: z.string().trim().min(4).max(12) }),
    response: adminStatsResponse,
    async handler(ctx, args): Promise<AdminStats> {
      const rows = await db(ctx).select().from(schema.adminConfig);
      const row = rows[0];
      if (!row || row.pinHash === "") throw new Error("لم يُحدَّد رمز المدير بعد");
      const hash = await sha256Hex(args.pin);
      if (hash !== row.pinHash) throw new Error("رمز غير صحيح");
      return computeAdminStats(ctx);
    },
  }),

  saveVenuePhoto: defineAction({
    description: "Admin only (PIN-verified): uploads a real photo for a catalog wedding venue, replacing its placeholder in the vendors section.",
    request: z.object({
      pin: z.string().trim().min(4).max(12),
      venueName: z.string().trim().min(1).max(200),
      image: imageInput,
    }),
    response: okResponse,
    async handler(ctx, args): Promise<Ok> {
      const rows = await db(ctx).select().from(schema.adminConfig);
      const row = rows[0];
      if (!row || row.pinHash === "") throw new Error("لم يُحدَّد رمز المدير بعد");
      const hash = await sha256Hex(args.pin);
      if (hash !== row.pinHash) throw new Error("رمز غير صحيح");
      const key = await putImage(ctx, "venue-photos", args.image.dataBase64, args.image.mimeType);
      const d = db(ctx);
      const existing = await d
        .select()
        .from(schema.venuePhotos)
        .where(eq(schema.venuePhotos.venueName, args.venueName));
      if (existing.length > 0) {
        await d
          .update(schema.venuePhotos)
          .set({ imageBlobKey: key, updatedAt: new Date() })
          .where(eq(schema.venuePhotos.venueName, args.venueName));
      } else {
        await d.insert(schema.venuePhotos).values({
          venueName: args.venueName,
          imageBlobKey: key,
        });
      }
      ctx.invalidateQueries();
      return OK;
    },
  }),
} satisfies ActionsModule;
