import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  Coop,
  Farm,
  FeedItem,
  FinancialSummary,
  HealthRecord,
  LivestockBatch,
  ProductionRecord,
  Transaction,
} from '../../domain/types';
import { formatRupiah, PRODUCTION_TYPE_LABELS, TRANSACTION_CATEGORY_LABELS } from '../../domain/formatters';

interface ExportReportPayload {
  farm: Farm;
  periodLabel: string;
  financial: FinancialSummary;
  batches: LivestockBatch[];
  coops: Coop[];
  feeds: FeedItem[];
  productions: ProductionRecord[];
  healthRecords: HealthRecord[];
  transactions: Transaction[];
}

export function exportFarmReportPdf(payload: ExportReportPayload): void {
  const doc = new jsPDF();
  const title = `Laporan Peternakan — ${payload.farm.name}`;
  doc.setFontSize(16);
  doc.text(title, 14, 18);
  doc.setFontSize(10);
  doc.setTextColor(90);
  doc.text(`Periode: ${payload.periodLabel} · Lokasi: ${payload.farm.location}`, 14, 25);

  autoTable(doc, {
    startY: 32,
    head: [['Ringkasan Keuangan', 'Nilai']],
    body: [
      ['Total Modal Tercatat', formatRupiah(payload.financial.totalCapital)],
      ['Total Pemasukan', formatRupiah(payload.financial.totalIncome)],
      ['Total Pengeluaran', formatRupiah(payload.financial.totalExpense)],
      ['Laba / Rugi Bersih', formatRupiah(payload.financial.netProfit)],
      ['Margin Keuntungan', `${payload.financial.profitMarginPct.toFixed(1)}%`],
    ],
    headStyles: { fillColor: [21, 128, 61] },
  });

  const afterFinanceY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 80;

  autoTable(doc, {
    startY: afterFinanceY + 8,
    head: [['Kelompok Ternak', 'Kategori', 'Populasi', 'Status']],
    body: payload.batches.map((b) => [
      b.name,
      b.customCategory || b.category,
      `${b.count} ekor`,
      b.status,
    ]),
    headStyles: { fillColor: [21, 128, 61] },
  });

  const afterLivestockY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140;

  autoTable(doc, {
    startY: afterLivestockY + 8,
    head: [['Tanggal', 'Jenis Produksi', 'Kelompok', 'Jumlah', 'Estimasi Nilai']],
    body: payload.productions.slice(0, 25).map((p) => [
      p.recordedAt,
      PRODUCTION_TYPE_LABELS[p.productType] ?? p.productType,
      p.batchName,
      `${p.quantity} ${p.unit}`,
      formatRupiah(p.estimatedValue),
    ]),
    headStyles: { fillColor: [21, 128, 61] },
  });

  const afterProdY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 200;

  autoTable(doc, {
    startY: afterProdY + 8,
    head: [['Tanggal', 'Tipe', 'Kategori', 'Keterangan', 'Nominal']],
    body: payload.transactions.slice(0, 30).map((t) => [
      t.txDate,
      t.txType,
      TRANSACTION_CATEGORY_LABELS[t.category] ?? t.category,
      t.description,
      formatRupiah(t.amount),
    ]),
    headStyles: { fillColor: [21, 128, 61] },
  });

  const slug = payload.farm.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`framova-laporan-${slug}.pdf`);
}

export function exportFarmReportExcel(payload: ExportReportPayload): void {
  const wb = XLSX.utils.book_new();

  const summarySheet = XLSX.utils.json_to_sheet([
    { Metrik: 'Nama Peternakan', Nilai: payload.farm.name },
    { Metrik: 'Lokasi', Nilai: payload.farm.location },
    { Metrik: 'Periode Laporan', Nilai: payload.periodLabel },
    { Metrik: 'Total Modal (Rp)', Nilai: payload.financial.totalCapital },
    { Metrik: 'Total Pemasukan (Rp)', Nilai: payload.financial.totalIncome },
    { Metrik: 'Total Pengeluaran (Rp)', Nilai: payload.financial.totalExpense },
    { Metrik: 'Laba / Rugi Bersih (Rp)', Nilai: payload.financial.netProfit },
    { Metrik: 'Margin (%)', Nilai: Number(payload.financial.profitMarginPct.toFixed(2)) },
  ]);
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Ringkasan');

  const livestockSheet = XLSX.utils.json_to_sheet(
    payload.batches.map((b) => ({
      Nama: b.name,
      Kategori: b.customCategory || b.category,
      Jumlah: b.count,
      UmurMinggu: b.ageWeeks,
      TanggalMasuk: b.acquiredDate,
      Status: b.status,
    }))
  );
  XLSX.utils.book_append_sheet(wb, livestockSheet, 'Ternak');

  const feedSheet = XLSX.utils.json_to_sheet(
    payload.feeds.map((f) => ({
      NamaPakan: f.name,
      Kategori: f.category,
      StokKg: f.stockKg,
      KonsumsiHarianKg: f.dailyConsumptionKg,
      HargaPerKg: f.unitPrice,
      AmbangMinimumKg: f.minThresholdKg,
    }))
  );
  XLSX.utils.book_append_sheet(wb, feedSheet, 'Pakan');

  const prodSheet = XLSX.utils.json_to_sheet(
    payload.productions.map((p) => ({
      Tanggal: p.recordedAt,
      Jenis: p.productType,
      Batch: p.batchName,
      Jumlah: p.quantity,
      Satuan: p.unit,
      EstimasiNilaiRp: p.estimatedValue,
    }))
  );
  XLSX.utils.book_append_sheet(wb, prodSheet, 'Produksi');

  const txSheet = XLSX.utils.json_to_sheet(
    payload.transactions.map((t) => ({
      Tanggal: t.txDate,
      Tipe: t.txType,
      Kategori: t.category,
      Deskripsi: t.description,
      NominalRp: t.amount,
    }))
  );
  XLSX.utils.book_append_sheet(wb, txSheet, 'Keuangan');

  const healthSheet = XLSX.utils.json_to_sheet(
    payload.healthRecords.map((h) => ({
      Tanggal: h.recordedAt,
      Batch: h.batchName,
      Jenis: h.recordType,
      Kondisi: h.condition,
      Mortalitas: h.mortalityCount,
      BiayaRp: h.cost,
    }))
  );
  XLSX.utils.book_append_sheet(wb, healthSheet, 'Kesehatan');

  const slug = payload.farm.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  XLSX.writeFile(wb, `framova-laporan-${slug}.xlsx`);
}
