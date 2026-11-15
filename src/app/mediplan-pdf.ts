import type { Lang, Mediplan } from "./types";
import { T } from "./translations";
import { encodeChmed23a } from "./chmed23a";
import { formatDate, formatDateTime } from "./date-format";

export function createMediplanQrPayload(plan: Mediplan) {
  return encodeChmed23a(plan);
}

function safeFilename(name: string) {
  const normalized = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  return `${normalized.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-|-$/g, "") || "mediplan"}.pdf`;
}


export async function shareMediplanPdf(plan: Mediplan, lang: Lang) {
  const previewWindow = window.open("", "_blank");
  const [{ jsPDF }, { default: autoTable }, { default: QRCode }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    import("qrcode"),
  ]);
  const t = T[lang];
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const margin = 14;
  const qrPayload = createMediplanQrPayload(plan);
  const qrDataUrl = await QRCode.toDataURL(qrPayload, { errorCorrectionLevel: "L", margin: 1, width: 420 });

  pdf.setFillColor(31, 111, 99);
  pdf.roundedRect(margin, 13, 10, 28, 3, 3, "F");
  pdf.setFillColor(75, 166, 181);
  pdf.roundedRect(margin + 7, 13, 10, 28, 3, 3, "F");
  pdf.setTextColor(24, 70, 65);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  pdf.text("DigiMed", margin + 22, 23);
  pdf.setFontSize(10);
  pdf.setTextColor(40);
  pdf.text(lang === "de" ? "Persönlicher Medikamentenplan" : "Personal medication plan", margin + 22, 30);

  pdf.setFontSize(17);
  pdf.setTextColor(20);
  const patient = plan.chmed?.patient;
  pdf.text(patient ? `${patient.fName} ${patient.lName}` : plan.name, 95, 19, { maxWidth: 120 });
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8.5);
  pdf.setTextColor(75);
  if (patient) {
    pdf.text(`${lang === "de" ? "Geburtsdatum" : "Date of birth"}: ${formatDate(patient.bdt)}`, 95, 26);
    const address = [patient.street, [patient.zip, patient.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
    if (address) pdf.text(address, 95, 31);
    if (patient.phones?.[0]) pdf.text(patient.phones[0], 95, 36);
    pdf.setFont("helvetica", "bold");
    pdf.text(plan.name, 95, 42, { maxWidth: 120 });
    pdf.setFont("helvetica", "normal");
  } else {
    pdf.text(`${t.importedOn}: ${formatDate(plan.importedAt)}`, 95, 27);
    pdf.text(`${t.lStart}: ${formatDate(plan.activeFrom || plan.importedAt)}`, 95, 32);
    pdf.text(`${t.lEnd}: ${plan.activeUntil ? formatDate(plan.activeUntil) : t.openEnded}`, 95, 37);
  }

  const qrSize = 37;
  const qrX = pageWidth - margin - qrSize;
  pdf.addImage(qrDataUrl, "PNG", qrX, 8, qrSize, qrSize);
  pdf.setFontSize(6.5);
  pdf.setTextColor(90);
  pdf.text("QR: CHMED23A", qrX + qrSize / 2, 48, { align: "center" });

  pdf.setDrawColor(120);
  pdf.line(margin, 51, pageWidth - margin, 51);
  pdf.setFontSize(7.5);
  pdf.setTextColor(70);
  pdf.text(`${lang === "de" ? "Letzter Stand" : "Generated"}: ${formatDateTime(new Date().toISOString())}`, margin, 56);

  const rows = plan.medications.map((medication) => {
    const fixedSchedule = [medication.morning, medication.noon, medication.evening, medication.night].some(Boolean);
    return [
      medication.name,
      medication.morning ? "1" : "-",
      medication.noon ? "1" : "-",
      medication.evening ? "1" : "-",
      medication.night ? "1" : "-",
      medication.dose,
      fixedSchedule ? t.mpDailyLabel : t.mpNonDailyLabel,
      medication.instructions || "-",
      medication.reason || "-",
      medication.prescriber || "-",
    ];
  });

  autoTable(pdf, {
    startY: 59,
    margin: { left: margin, right: margin, bottom: 14 },
    head: [[t.mpMedName, t.periodLabels.Morning, t.periodLabels.Noon, t.periodLabels.Evening, t.periodLabels.Night, t.mpDoseLabel, t.mpDailyLabel, t.mpInstrLabel, t.lReason, t.lPrescribed]],
    body: rows,
    theme: "grid",
    styles: { font: "helvetica", fontSize: 7.2, cellPadding: 2.2, lineColor: [120, 120, 120], lineWidth: 0.15, valign: "middle", textColor: [25, 25, 25] },
    headStyles: { fillColor: [224, 224, 220], textColor: [20, 20, 20], fontStyle: "bold", fontSize: 7 },
    alternateRowStyles: { fillColor: [249, 249, 247] },
    columnStyles: {
      0: { cellWidth: 38, fontStyle: "bold" },
      1: { cellWidth: 12, halign: "center" },
      2: { cellWidth: 12, halign: "center" },
      3: { cellWidth: 12, halign: "center" },
      4: { cellWidth: 12, halign: "center" },
      5: { cellWidth: 25 },
      6: { cellWidth: 21 },
      7: { cellWidth: 48 },
      8: { cellWidth: 35 },
      9: { cellWidth: 34 },
    },
    didDrawPage: ({ pageNumber }) => {
      pdf.setFontSize(7);
      pdf.setTextColor(110);
      pdf.text(`${t.appName} | ${pageNumber}`, pageWidth - margin, pdf.internal.pageSize.getHeight() - 6, { align: "right" });
    },
  });

  const filename = safeFilename(plan.name);
  const url = URL.createObjectURL(pdf.output("blob"));
  if (previewWindow) {
    previewWindow.location.href = url;
  } else {
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
  }
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
