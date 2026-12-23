import { isNative } from './native.js';

/**
 * Mode demo: buka aplikasi dengan ?demo=1.
 * Memakai database dan kunci localStorage terpisah, jadi data toko asli di browser yang sama tidak tersentuh.
 */
export const isDemo = !isNative && new URLSearchParams(location.search).has('demo');
export const DB_NAME = isDemo ? 'kasir-warung-demo' : 'kasir-warung';
export const storeKey = (k) => (isDemo ? `demo.${k}` : k);

const SEEDED_KEY = 'demo.seededOn';
const HARI = 14;

const PRODUK = [
  // barcode, nama, kategori, satuan, modal, jual, stok akhir, stok minimum
  ['2000000000015', 'Mie Goreng Instan', 'Mie Instan', 'pcs', 2700, 3500, 40, 10],
  ['2000000000022', 'Mie Kuah Soto', 'Mie Instan', 'pcs', 2600, 3300, 30, 10],
  ['2000000000039', 'Air Mineral 600ml', 'Minuman', 'btl', 2800, 4000, 48, 12],
  ['2000000000046', 'Teh Botol 450ml', 'Minuman', 'btl', 4200, 6000, 24, 12],
  ['2000000000053', 'Kopi Sachet', 'Minuman', 'sachet', 1300, 2000, 60, 20],
  ['2000000000060', 'Gula Pasir 1kg', 'Sembako', 'kg', 15500, 18000, 4, 5],
  ['2000000000077', 'Minyak Goreng 1L', 'Sembako', 'pcs', 17500, 21000, 12, 5],
  ['2000000000084', 'Beras 5kg', 'Sembako', 'sak', 66000, 74000, 7, 3],
  ['2000000000091', 'Telur Ayam', 'Sembako', 'butir', 1800, 2500, 90, 30],
  ['2000000000107', 'Sabun Mandi 75g', 'Kebersihan', 'pcs', 3200, 4500, 0, 5],
];
const PELANGGAN = ['Bu Rina (contoh)', 'Pak Dodi (contoh)'];

// acak tetap, supaya isi demo selalu masuk akal dan bisa diuji
function acak(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const pad = (n, l = 2) => String(n).padStart(l, '0');
const awalHari = (t) => new Date(new Date(t).setHours(0, 0, 0, 0));

/** Susun isi demo: penjualan 14 hari terakhir, kasbon, dan pengeluaran. Tidak ada tanggal di masa depan. */
export function buatDataDemo(now = Date.now()) {
  const r = acak(7);
  const mulai = awalHari(now);
  mulai.setDate(mulai.getDate() - (HARI - 1));
  const products = PRODUK.map(([barcode, name, category, unit, buyPrice, sellPrice, stock, minStock], i) => ({
    id: i + 1, barcode, name, category, unit, buyPrice, sellPrice, stock, minStock,
    altCodes: [], codes: [barcode], createdAt: mulai.getTime(), updatedAt: mulai.getTime(),
  }));
  const sales = [];
  const stockMoves = [];
  const cashflow = [];
  const terjual = new Map();

  for (let h = 0; h < HARI; h++) {
    const hari = new Date(mulai);
    hari.setDate(hari.getDate() + h);
    const jumlah = 6 + Math.floor(r() * 7);
    const waktu = Array.from({ length: jumlah }, () => hari.getTime() + Math.floor((7 + r() * 13) * 3600000)).sort((a, b) => a - b);
    let urut = 0;
    for (const date of waktu) {
      const pilih = new Map();
      const macam = 1 + Math.floor(r() * 3);
      for (let k = 0; k < macam; k++) pilih.set(Math.floor(r() * products.length), 1 + Math.floor(r() * 3));
      const m = r();
      if (date > now) continue;
      const items = [...pilih].map(([i, qty]) => {
        const p = products[i];
        return { productId: p.id, name: p.name, barcode: p.barcode, unit: p.unit, price: p.sellPrice, buyPrice: p.buyPrice, qty };
      });
      const total = items.reduce((s, i) => s + i.price * i.qty, 0);
      const cost = items.reduce((s, i) => s + i.buyPrice * i.qty, 0);
      const method = m < 0.62 ? 'tunai' : m < 0.86 ? 'qris' : m < 0.94 ? 'transfer' : 'kasbon';
      const utang = method === 'kasbon';
      const paid = utang ? 0 : method === 'tunai' ? Math.ceil(total / 10000) * 10000 : total;
      const id = sales.length + 1;
      const no = `${pad(hari.getFullYear() % 100)}${pad(hari.getMonth() + 1)}${pad(hari.getDate())}-${pad(++urut, 4)}`;
      sales.push({
        id, no, date, items, subtotal: total, discount: 0, tax: 0, total, cost, profit: total - cost,
        paid, change: utang ? 0 : paid - total, method, customer: utang ? PELANGGAN[id % PELANGGAN.length] : '',
        note: '', cashier: 'Kasir Demo', status: utang ? 'utang' : 'lunas', debtPaid: 0,
      });
      for (const i of items) {
        terjual.set(i.productId, (terjual.get(i.productId) || 0) + i.qty);
        stockMoves.push({ productId: i.productId, date, type: 'jual', qty: -i.qty, ref: no, note: '' });
      }
      if (!utang) cashflow.push({ date, type: 'masuk', category: 'Penjualan', amount: total, note: `Nota ${no}`, ref: id, auto: true });
    }
  }
  for (const p of products) {
    stockMoves.push({ productId: p.id, date: mulai.getTime(), type: 'awal', qty: p.stock + (terjual.get(p.id) || 0), ref: 'Stok awal', note: '' });
  }
  const tanggal = (h) => new Date(mulai).setDate(mulai.getDate() + h) + 9 * 3600000;
  cashflow.push(
    { date: tanggal(3), type: 'keluar', category: 'Listrik', amount: 150000, note: 'Token listrik (contoh)' },
    { date: tanggal(9), type: 'keluar', category: 'Lain-lain', amount: 45000, note: 'Kantong plastik (contoh)' }
  );
  return { products, sales, stockMoves, cashflow };
}

const hariIni = () => awalHari(Date.now()).toDateString();

/** Isi database demo saat pertama dibuka, saat berganti hari, atau saat diminta. */
export async function siapkanDemo(db, { paksa = false } = {}) {
  if (!isDemo) return;
  if (!paksa && localStorage.getItem(SEEDED_KEY) === hariIni() && (await db.settings.count())) return;
  const data = buatDataDemo();
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) await t.clear();
    for (const [nama, baris] of Object.entries(data)) await db.table(nama).bulkAdd(baris);
    await db.settings.bulkPut([
      { key: 'storeName', value: 'Warung Demo' },
      { key: 'storeAddress', value: 'Data contoh, bukan toko sungguhan' },
      { key: 'cashierName', value: 'Kasir Demo' },
      { key: 'printMethod', value: 'browser' },
    ]);
  });
  for (const k of Object.keys(localStorage)) if (k.startsWith('demo.pos.')) localStorage.removeItem(k);
  localStorage.setItem(SEEDED_KEY, hariIni());
}
