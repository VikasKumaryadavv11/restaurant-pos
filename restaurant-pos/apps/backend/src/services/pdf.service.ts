import PDFDocument from 'pdfkit';

export const pdfService = {
  async generateBillPDF(bill: any): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 40 });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const restaurant = bill.order?.branch?.restaurant;
      const table = bill.order?.table;

      // Header
      doc.fontSize(20).font('Helvetica-Bold').text(restaurant?.name ?? 'Restaurant', { align: 'center' });
      doc.fontSize(10).font('Helvetica').text(restaurant?.address ?? '', { align: 'center' });
      if (restaurant?.gstNumber) doc.text(`GSTIN: ${restaurant.gstNumber}`, { align: 'center' });
      doc.moveDown();

      // Bill info
      doc.fontSize(12).font('Helvetica-Bold').text('TAX INVOICE', { align: 'center' });
      doc.moveDown(0.5);
      doc.fontSize(10).font('Helvetica');
      doc.text(`Bill No: ${bill.billNumber}`, 40);
      doc.text(`Date: ${new Date(bill.createdAt).toLocaleString()}`, 40);
      if (table) doc.text(`Table: ${table.number}`, 40);
      if (bill.order?.customer) doc.text(`Customer: ${bill.order.customer.name}`, 40);
      doc.moveDown();

      // Divider
      doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke();
      doc.moveDown(0.5);

      // Items header
      doc.font('Helvetica-Bold');
      doc.text('Item', 40, doc.y, { width: 220 });
      doc.text('Qty', 260, doc.y - doc.currentLineHeight(), { width: 60, align: 'right' });
      doc.text('Rate', 320, doc.y - doc.currentLineHeight(), { width: 80, align: 'right' });
      doc.text('Amount', 400, doc.y - doc.currentLineHeight(), { width: 100, align: 'right' });
      doc.moveDown(0.5);
      doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke();
      doc.moveDown(0.5);

      // Items
      doc.font('Helvetica');
      for (const item of bill.order?.items ?? []) {
        const y = doc.y;
        doc.text(item.menuItem?.name ?? '', 40, y, { width: 220 });
        doc.text(String(item.quantity), 260, y, { width: 60, align: 'right' });
        doc.text(`${Number(item.unitPrice).toFixed(2)}`, 320, y, { width: 80, align: 'right' });
        doc.text(`${Number(item.totalPrice).toFixed(2)}`, 400, y, { width: 100, align: 'right' });
        doc.moveDown();
      }

      doc.moveDown(0.5);
      doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke();
      doc.moveDown(0.5);

      // Totals
      const addTotalRow = (label: string, value: string, bold = false) => {
        doc.font(bold ? 'Helvetica-Bold' : 'Helvetica');
        doc.text(label, 320, doc.y, { width: 130 });
        doc.text(value, 450, doc.y - doc.currentLineHeight(), { width: 100, align: 'right' });
        doc.moveDown(0.3);
      };

      const sym = restaurant?.currency === 'INR' ? '₹' : '$';
      addTotalRow('Subtotal:', `${sym}${Number(bill.subtotal).toFixed(2)}`);
      if (Number(bill.cgst) > 0) addTotalRow(`CGST:`, `${sym}${Number(bill.cgst).toFixed(2)}`);
      if (Number(bill.sgst) > 0) addTotalRow(`SGST:`, `${sym}${Number(bill.sgst).toFixed(2)}`);
      if (Number(bill.serviceCharge) > 0) addTotalRow('Service Charge:', `${sym}${Number(bill.serviceCharge).toFixed(2)}`);
      if (Number(bill.discount) > 0) addTotalRow('Discount:', `-${sym}${Number(bill.discount).toFixed(2)}`);
      if (Number(bill.roundOff) !== 0) addTotalRow('Round Off:', `${sym}${Number(bill.roundOff).toFixed(2)}`);
      addTotalRow('TOTAL:', `${sym}${Number(bill.totalAmount).toFixed(2)}`, true);

      // Payment
      doc.moveDown();
      doc.font('Helvetica-Bold').text('Payment Details:', 40);
      doc.font('Helvetica');
      for (const payment of bill.payments ?? []) {
        doc.text(`${payment.method}: ${sym}${Number(payment.amount).toFixed(2)}`, 40);
      }

      // Footer
      doc.moveDown(2);
      doc.fontSize(9).font('Helvetica').text('Thank you for dining with us!', { align: 'center' });

      doc.end();
    });
  },
};
