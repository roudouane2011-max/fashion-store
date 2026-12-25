import React from 'react';
import { DocumentPreviewModal } from './DocumentPreviewModal';

interface BordereauPreviewModalProps {
  orderId: number | null;
  orderNumber: string;
  onClose: () => void;
  onToast: (text: string, kind?: 'success' | 'error' | 'info') => void;
}

export function BordereauPreviewModal({
  orderId,
  orderNumber,
  onClose,
  onToast
}: BordereauPreviewModalProps): React.ReactElement | null {
  return (
    <DocumentPreviewModal
      docId={orderId}
      title={`معاينة بوليصة الشحن VIP — ${orderNumber}`}
      subtitle="مقاس A5 بخط Cairo جاهز للطباعة أو التصدير كملف PDF"
      loadHtml={(id) => window.api.getOrderBordereauHtml(id) as Promise<string>}
      printDoc={(id) => window.api.printOrderBordereau(id)}
      exportPdf={(id) =>
        window.api.exportOrderBordereauPdf(id) as Promise<{ saved: boolean; filePath?: string }>
      }
      onClose={onClose}
      onToast={onToast}
    />
  );
}
