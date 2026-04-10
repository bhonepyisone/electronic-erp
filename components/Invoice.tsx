
import React from 'react';
import type { SaleTransaction, CompanyInfo, AppStore } from '../types';
import LazyBarcode from './barcode/LazyBarcode';
import { formatCurrency, getCurrencyConfigFromSettings } from '../utils/currencyFormatter';

const parseDate = (value: unknown): Date => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? new Date() : value;
  }

  if (value && typeof value === 'object' && 'toDate' in (value as Record<string, unknown>)) {
    const converter = (value as { toDate?: () => Date }).toDate;
    if (typeof converter === 'function') {
      const converted = converter();
      return Number.isNaN(converted.getTime()) ? new Date() : converted;
    }
  }

  const parsed = new Date(String(value ?? ''));
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
};

const Invoice: React.FC<{ transaction: SaleTransaction, companyInfo: CompanyInfo, store: AppStore }> = ({ transaction, companyInfo, store }) => {
  const { appSettings } = store;
  const { 
    invoiceHeaderText, 
    invoiceFooterText, 
    termsAndConditions, 
    showLogo, 
    showCustomerDetails, 
    showStaffName, 
    showBarcode, 
    receiptPaperSize,
    // Receipt Customization Options
    showDiscounts,
    showTaxBreakdown,
    showItemSKU,
    showItemWarranty,
    showItemDescription,
    receiptHeaderMessage,
    receiptFooterMessage,
    receiptLogo,
    receiptFooterImage,
    showPromotionalMessage,
    promotionalMessage
  } = appSettings.pos;

  // We can default to A4 for printing if desired, but here we respect the setting
  // However, the print media query below enforces proper A4 behavior if selected
  const isA4 = receiptPaperSize === 'A4';

  const typeLabel = {
    'Sale': 'Receipt',
    'Return': 'Credit Note',
    'Damage': 'Damage Report',
    'Internal Use': 'Internal Use',
    'Service': 'Service Invoice',
    'Credit': 'Credit Invoice',
    'Debt Payment': 'Payment Receipt'
  }[transaction.type] || 'Receipt';

  const title = invoiceHeaderText || typeLabel;
  const receiptOffsetTopMm = Number(appSettings.pos.printCalibration?.receipt?.offsetTopMm ?? 0);
  const receiptOffsetLeftMm = Number(appSettings.pos.printCalibration?.receipt?.offsetLeftMm ?? 0);
  const watermarkLogo = receiptLogo || companyInfo.logo;
  const receiptCompanyName = appSettings.pos.receiptCompanyName?.trim() || companyInfo.name || 'Company Name';
  const invoiceCode = transaction.id;
  const invoiceBarcodeValue = invoiceCode;
  const originalSaleLabel = transaction.originalSaleId;
  const currencyConfig = getCurrencyConfigFromSettings(appSettings);
  const formatMoney = (amount: number) => formatCurrency(amount, currencyConfig);

  // Layout Classes based on Paper Size
  const containerClass = isA4 
    ? "w-full max-w-[210mm] mx-auto bg-white text-slate-900 font-sans text-sm shadow-2xl" 
    : "w-full max-w-[80mm] mx-auto bg-white text-slate-900 font-mono text-xs shadow-2xl relative";

  // Font sizes in pt
  const companyNameSize = isA4 ? '18pt' : '14pt';
  const bodySize = isA4 ? '10pt' : '8pt';
  const labelSize = isA4 ? '11pt' : '9pt';
  const watermarkSize = isA4 ? '42pt' : '26pt';
  const logoHeight = isA4 ? '12mm' : '10mm';
  const itemsPerPage = isA4 ? 6 : transaction.items.length;
  const itemPages = [];
  for (let i = 0; i < transaction.items.length; i += itemsPerPage) {
    itemPages.push(transaction.items.slice(i, i + itemsPerPage));
  }

  const renderA4Page = (pageItems: typeof transaction.items, pageIndex: number) => {
    const displayAddress = companyInfo.address || '';
    const displayPhone = companyInfo.phone || '';
    const displayEmail = companyInfo.email || '';
    const displayCashier = showStaffName && transaction.staffName ? transaction.staffName : '';
    const displayCustomer = transaction.customerName || 'Walk-in Customer';
    const displayDate = parseDate(transaction.date).toLocaleDateString();
    const displayTime = parseDate(transaction.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const isFinalPage = pageIndex === itemPages.length - 1;
    const placeholderRows = Array.from({ length: Math.max(0, itemsPerPage - pageItems.length) });

    return (
      <div
        key={`a4-page-${pageIndex}`}
        style={{
          position: 'relative',
          width: '210mm',
          height: '297mm',
          boxSizing: 'border-box',
          pageBreakAfter: pageIndex < itemPages.length - 1 ? 'always' : 'auto',
          breakAfter: pageIndex < itemPages.length - 1 ? 'page' : 'auto',
          breakInside: 'avoid',
          overflow: 'hidden',
          fontFamily: 'Arial, Helvetica, sans-serif'
        }}
      >
        {showLogo && (
          <div
            style={{
              position: 'absolute',
              left: '6mm',
              top: '4mm',
              width: '26mm',
              height: '26mm',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden'
            }}
          >
            {receiptLogo ? (
              <img
                src={receiptLogo}
                alt="Receipt Logo"
                style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
              />
            ) : companyInfo.logo ? (
              <img
                src={companyInfo.logo}
                alt="Logo"
                style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
              />
            ) : (
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  backgroundColor: '#111111',
                  color: '#ffffff',
                  borderRadius: '3mm',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: 'Arial, Helvetica, sans-serif',
                  fontWeight: 'bold',
                  fontSize: '13pt'
                }}
              >
                {receiptCompanyName.substring(0, 1).toUpperCase()}
              </div>
            )}
          </div>
        )}

        <div
          style={{
            position: 'absolute',
            left: '34mm',
            right: '60mm',
            top: '10mm',
            textAlign: 'center',
            fontSize: '25pt',
            color: '#2a75bc',
            fontWeight: 700,
            lineHeight: 1.02,
            whiteSpace: 'normal',
            wordBreak: 'break-word'
          }}
        >
          {receiptCompanyName}
        </div>

        <div
          style={{
            position: 'absolute',
            left: '136mm',
            top: '34mm',
            fontSize: '8.75pt',
            color: '#333333',
            lineHeight: 1.05,
            width: '68mm',
            textAlign: 'right',
            minHeight: '9mm',
            maxHeight: '9mm',
            overflow: 'hidden'
          }}
        >
          {displayAddress}
        </div>

        <div
          style={{
            position: 'absolute',
            left: '136mm',
            top: '44mm',
            fontSize: '8.75pt',
            color: '#333333',
            lineHeight: 1,
            width: '68mm',
            textAlign: 'right',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
          }}
        >
          {displayPhone}
        </div>

        <div
          style={{
            position: 'absolute',
            left: '6mm',
            top: '28mm',
            fontSize: '12pt',
            color: '#111111',
            fontWeight: 500,
            letterSpacing: '0.2px'
          }}
        >
          Invoice #: {invoiceCode}
        </div>

        {showBarcode && (
          <div style={{ position: 'absolute', left: '6mm', top: '35mm', width: '66mm' }}>
            <LazyBarcode value={invoiceBarcodeValue} format="CODE128" width={1} height={18} margin={0} displayValue={false} />
          </div>
        )}

        <div
          style={{
            position: 'absolute',
            left: '6mm',
            top: showBarcode ? '46mm' : '35mm',
            fontSize: '9pt',
            color: '#333333',
            minWidth: '58mm'
          }}
        >
          Date &amp; Time: {displayDate} {displayTime}
        </div>

        <div
          style={{
            position: 'absolute',
            left: '136mm',
            top: showBarcode ? '50mm' : '35mm',
            fontSize: '9pt',
            color: '#333333',
            width: '68mm',
            textAlign: 'right',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
          }}
        >
          {displayEmail}
        </div>

        <div
          style={{
            position: 'absolute',
            left: '6mm',
            top: '57mm',
            fontSize: '10pt',
            color: '#333333',
            width: '96mm',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
          }}
        >
          <span style={{ fontWeight: 600 }}>Billed to :</span> {showCustomerDetails ? displayCustomer : ''}
        </div>

        {originalSaleLabel && (
          <div
            style={{
              position: 'absolute',
              left: '6mm',
              top: '61mm',
              fontSize: '9pt',
              color: '#92400e',
              width: '96mm',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            <span style={{ fontWeight: 600 }}>Original Sale :</span> {originalSaleLabel}
          </div>
        )}

        <div
          style={{
            position: 'absolute',
            left: '136mm',
            top: '57mm',
            fontSize: '10pt',
            color: '#333333',
            width: '68mm',
            textAlign: 'right',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
          }}
        >
          <span style={{ fontWeight: 600 }}>Cashier :</span> {displayCashier}
        </div>

        <div style={{ position: 'absolute', left: '6mm', right: '6mm', top: '64mm', borderTop: '0.35mm solid #111111' }} />

        {watermarkLogo && (
          <img
            src={watermarkLogo}
            alt="Watermark"
            style={{
              position: 'absolute',
              right: '-15mm',
              top: '45mm',
              width: '150mm',
              height: '150mm',
              objectFit: 'contain',
              opacity: 0.05,
              pointerEvents: 'none'
            }}
          />
        )}

        <div
          style={{
            position: 'absolute',
            left: '6mm',
            right: '6mm',
            top: '67mm',
            height: '8mm',
            display: 'grid',
            gridTemplateColumns: '1fr 18mm 28mm 30mm',
            alignItems: 'center',
            borderBottom: '0.3mm solid #111111',
            borderTop: '0.3mm solid #111111',
            fontSize: '8.5pt',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.4px'
          }}
        >
          <div style={{ paddingLeft: '1mm' }}>Item Description</div>
          <div style={{ textAlign: 'center' }}>Qty</div>
          <div style={{ textAlign: 'right' }}>Unit Price</div>
          <div style={{ textAlign: 'right' }}>Amount</div>
        </div>

        <div style={{ position: 'absolute', left: '6mm', right: '6mm', top: '76mm', height: '118mm' }}>
          {pageItems.map((item, index) => {
            const itemSummary = [
              showItemDescription ? item.productName : '',
              item.name !== 'Standard' ? item.name : '',
              showItemSKU && item.sku ? `SKU: ${item.sku}` : '',
              showItemWarranty && item.warranty ? `WTY: ${item.warranty}` : ''
            ].filter(Boolean).join(' • ');

            return (
            <div
              key={`${pageIndex}-${index}`}
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 18mm 28mm 30mm',
                alignItems: 'center',
                height: '9mm',
                borderBottom: '0.2mm solid #e5e7eb',
                fontSize: '9pt',
                color: '#111111'
              }}
            >
              <div
                style={{
                  paddingLeft: '1mm',
                  paddingRight: '2mm',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                {itemSummary}
              </div>
              <div style={{ textAlign: 'center' }}>{item.cartQuantity}</div>
              <div style={{ textAlign: 'right' }}>{formatMoney(item.salePrice)}</div>
              <div style={{ textAlign: 'right', fontWeight: 600 }}>{formatMoney(item.salePrice * item.cartQuantity)}</div>
            </div>
            );
          })}
          {placeholderRows.map((_, index) => (
            <div
              key={`placeholder-${pageIndex}-${index}`}
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 18mm 28mm 30mm',
                alignItems: 'center',
                height: '9mm',
                borderBottom: '0.2mm solid #f1f5f9'
              }}
            />
          ))}
        </div>

        {isFinalPage ? (
          <>
            <div style={{ position: 'absolute', left: '6mm', right: '6mm', top: '154mm', borderTop: '0.35mm solid #111111', zIndex: 3 }} />

            <div style={{ position: 'absolute', left: '130mm', top: '159mm', fontSize: '9.5pt', color: '#333333', zIndex: 3 }}>Subtotal</div>
            <div style={{ position: 'absolute', right: '6mm', top: '159mm', fontSize: '9.5pt', color: '#333333', textAlign: 'right', zIndex: 3 }}>
              {formatMoney(transaction.subtotal)}
            </div>

            {showDiscounts && transaction.discount.value > 0 && (
              <>
                <div style={{ position: 'absolute', left: '130mm', top: '166mm', fontSize: '9.5pt', color: '#333333', zIndex: 3 }}>Discount</div>
                <div style={{ position: 'absolute', right: '6mm', top: '166mm', fontSize: '9.5pt', color: '#333333', textAlign: 'right', zIndex: 3 }}>
                  -{formatMoney(transaction.subtotal - (transaction.totalAmount - transaction.tax))}
                </div>
              </>
            )}

            {showTaxBreakdown && (
              <>
                <div style={{ position: 'absolute', left: '130mm', top: '173mm', fontSize: '9.5pt', color: '#333333', zIndex: 3 }}>
                  Tax ({appSettings.pos.defaultTaxRate}%)
                </div>
                <div style={{ position: 'absolute', right: '6mm', top: '173mm', fontSize: '9.5pt', color: '#333333', textAlign: 'right', zIndex: 3 }}>
                  {formatMoney(transaction.tax)}
                </div>
              </>
            )}

            <div style={{ position: 'absolute', left: '130mm', right: '6mm', top: '181mm', borderTop: '0.5mm solid #111111', zIndex: 3 }} />
            <div style={{ position: 'absolute', left: '130mm', top: '185mm', fontSize: '11pt', color: '#111111', fontWeight: 700, zIndex: 3 }}>
              Total
            </div>
            <div style={{ position: 'absolute', right: '6mm', top: '185mm', fontSize: '11pt', color: '#111111', textAlign: 'right', fontWeight: 700, zIndex: 3 }}>
              {formatMoney(transaction.totalAmount)}
            </div>

            <div
              style={{
                position: 'absolute',
                left: '6mm',
                top: '159mm',
                width: '96mm',
                fontSize: '9pt',
                color: '#333333',
                lineHeight: 1.35,
                zIndex: 3
              }}
            >
              <div>Payment Method: {transaction.paymentMethod}</div>
              {transaction.notes && (
                <div
                  style={{
                    marginTop: '4mm',
                    minHeight: '10mm',
                    maxHeight: '16mm',
                    overflow: 'hidden'
                  }}
                >
                  Note: {transaction.notes}
                </div>
              )}
              {receiptFooterMessage && (
                <div style={{ marginTop: '4mm', fontWeight: 600 }}>{receiptFooterMessage}</div>
              )}
              {termsAndConditions && (
                <div style={{ marginTop: '4mm', fontSize: '8pt', color: '#64748b', maxHeight: '16mm', overflow: 'hidden' }}>
                  {termsAndConditions}
                </div>
              )}
            </div>

            {receiptFooterImage && (
              <div
                style={{
                  position: 'absolute',
                  left: '0',
                  width: '210mm',
                  bottom: '10mm',
                  zIndex: 1
                }}
              >
                <img
                  src={receiptFooterImage}
                  alt="Payment"
                  style={{
                    display: 'block',
                    width: '210mm',
                    maxWidth: '210mm',
                    height: 'auto',
                    objectFit: 'contain'
                  }}
                />
              </div>
            )}

            <div
              className="invoice-a4-footer"
              style={{
                position: 'absolute',
                left: '0',
                right: '0',
                top: '280mm',
                height: '5mm',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '0 6mm',
                fontSize: '8pt',
                color: '#374151',
                backgroundColor: '#ffffff',
                boxSizing: 'border-box',
                zIndex: 10
              }}
            >
              <div>{receiptFooterMessage || invoiceFooterText || 'Thank you for shopping!'}</div>
              <div style={{ fontWeight: 600 }}>Powered by VOZZ ERP</div>
            </div>
          </>
        ) : (
          <div
            style={{
              position: 'absolute',
              left: '6mm',
              right: '6mm',
              bottom: '6mm',
              textAlign: 'right',
              fontSize: '8pt',
              color: '#64748b',
              fontWeight: 600
            }}
          >
            Continued on next page
          </div>
        )}
      </div>
    );
  };

  return (
    <div id="invoice-print-root" className={containerClass} style={{ padding: isA4 ? '0mm' : '2mm' }}>
      <style>{`
        @media print {
          @page {
            size: ${isA4 ? 'A4' : '80mm auto'};
            margin: 0;
          }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            width: ${isA4 ? '210mm' : '80mm'};
            background: #ffffff !important;
            color: #000000 !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          body * {
            visibility: hidden;
          }
          #invoice-print-root, #invoice-print-root * {
            visibility: visible;
            color: #000000 !important;
            background: transparent !important;
          }
          .invoice-a4-footer, .invoice-a4-footer * {
            background: #ffffff !important;
            color: #000000 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #invoice-print-root {
            position: fixed;
            left: ${isA4 ? `${receiptOffsetLeftMm}mm` : `calc(50% + ${receiptOffsetLeftMm}mm)`};
            top: ${receiptOffsetTopMm}mm;
            right: ${isA4 ? '0' : 'auto'};
            transform: ${isA4 ? 'none' : 'translateX(-50%)'};
            width: ${isA4 ? '210mm' : '80mm'};
            max-width: ${isA4 ? '210mm' : '80mm'};
            margin: 0;
            padding: ${isA4 ? '0mm' : '2mm'};
            box-sizing: border-box;
            background: white !important;
            font-family: Arial, Helvetica, sans-serif !important;
            color: black !important;
            box-shadow: none !important;
          }
          .print-hidden { display: none !important; }
          
          /* Thermal Specifics */
          .dashed-line { 
            border-bottom: 1px dashed #000 !important; 
            margin: 2mm 0;
          }
          .double-line {
            border-bottom: 3px double #000 !important;
            margin: 2mm 0;
          }
        }
      `}</style>
      
      {/* Thermal Receipt Top Edge (Visual only) */}
      {!isA4 && (
        <div className="absolute -top-2 left-0 w-full h-4 bg-white print:hidden" style={{ clipPath: 'polygon(0 100%, 5% 0, 10% 100%, 15% 0, 20% 100%, 25% 0, 30% 100%, 35% 0, 40% 100%, 45% 0, 50% 100%, 55% 0, 60% 100%, 65% 0, 70% 100%, 75% 0, 80% 100%, 85% 0, 90% 100%, 95% 0, 100% 100%)' }}></div>
      )}

      {isA4 ? (
        <div style={{ position: 'relative' }}>
          {itemPages.map((pageItems, pageIndex) => renderA4Page(pageItems, pageIndex))}
        </div>
      ) : (
        <div style={{ position: 'relative' }}>
          {itemPages.map((pageItems, pageIndex) => (
          <div
            key={`items-page-${pageIndex}`}
            style={{
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              minHeight: isA4 ? 'calc(297mm - 8mm)' : 'auto',
              pageBreakAfter: isA4 && pageIndex < itemPages.length - 1 ? 'always' : 'auto',
              breakAfter: isA4 && pageIndex < itemPages.length - 1 ? 'page' : 'auto',
              breakInside: 'avoid'
            }}
          >
            {/* Header Message */}
            {receiptHeaderMessage && (
              <div className="text-center mb-1">
                <p className="text-sm font-bold">{receiptHeaderMessage}</p>
              </div>
            )}

            {/* Repeated Header per Page */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: isA4 ? '4mm' : '2mm', marginBottom: isA4 ? '1.5mm' : '1mm' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: isA4 ? '2mm' : '1.5mm', minWidth: 0 }}>
                {showLogo && (
                  <div>
                    {receiptLogo ? (
                      <img 
                        src={receiptLogo} 
                        alt="Receipt Logo" 
                        style={{ height: logoHeight, width: 'auto', objectFit: 'contain' }}
                      />
                    ) : companyInfo.logo ? (
                      <img 
                        src={companyInfo.logo} 
                        alt="Logo" 
                        style={{ height: logoHeight, width: 'auto', objectFit: 'contain' }}
                      />
                    ) : (
                      <div 
                        style={{ 
                          width: logoHeight, 
                          height: logoHeight, 
                          backgroundColor: 'black', 
                          color: 'white', 
                          borderRadius: '50%', 
                          display: 'flex', 
                          alignItems: 'center', 
                          justifyContent: 'center',
                          fontFamily: 'Arial, Helvetica, sans-serif',
                          fontWeight: 'bold',
                          fontSize: isA4 ? '12pt' : '10pt'
                        }}
                      >
                        {receiptCompanyName.substring(0, 1).toUpperCase()}
                      </div>
                    )}
                  </div>
                )}
                <div style={{ fontWeight: 'bold', fontSize: isA4 ? '12pt' : companyNameSize, textTransform: 'uppercase', lineHeight: 1.1, whiteSpace: 'nowrap' }}>
                  {receiptCompanyName}
                </div>
              </div>
              <div style={{ fontSize: isA4 ? '8pt' : bodySize, lineHeight: 1.15, color: '#333333', textAlign: 'right', maxWidth: '45%' }}>
                {companyInfo.address && companyInfo.address.split(',').slice(0, 2).map((part, idx) => (
                  <div key={idx}>{part.trim()}</div>
                ))}
                {companyInfo.phone && <div>Tel: {companyInfo.phone}</div>}
                {companyInfo.email && <div>Email: {companyInfo.email}</div>}
              </div>
            </div>

            <div style={{ borderTop: '1px solid #000', borderBottom: '1px solid #000', padding: isA4 ? '1.5mm 0' : '2mm 0', marginBottom: isA4 ? '1.5mm' : '1.5mm' }}>
              <div style={{ textAlign: 'center', fontWeight: 'bold', fontSize: isA4 ? '9pt' : labelSize, letterSpacing: '0.5px' }}>{title}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', fontSize: isA4 ? '8pt' : bodySize, marginTop: '0.5mm' }}>
                <div>Invoice #: {transaction.id}</div>
                {transaction.originalSaleId && <div>Original Sale: {transaction.originalSaleId}</div>}
                <div>Date: {parseDate(transaction.date).toLocaleDateString()}</div>
                <div>Time: {parseDate(transaction.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
                {showStaffName && transaction.staffName && <div>Cashier: {transaction.staffName.split(' ')[0]}</div>}
              </div>
            </div>

            {showCustomerDetails && (
              <div style={{ marginBottom: isA4 ? '1.5mm' : '1.5mm' }}>
                <div style={{ fontWeight: 'bold', fontSize: isA4 ? '9pt' : labelSize }}>Bill To</div>
                <div style={{ fontWeight: 'bold', fontSize: isA4 ? '8.5pt' : bodySize }}>{transaction.customerName || 'Walk-in Customer'}</div>
                {transaction.customerId && <div style={{ fontSize: isA4 ? '8pt' : bodySize, color: '#666666' }}>ID: {transaction.customerId}</div>}
              </div>
            )}

            <div style={{ position: 'relative', flex: 1 }}>
              <div 
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'flex-end',
                  paddingRight: isA4 ? '8mm' : '4mm',
                  paddingBottom: isA4 ? '29mm' : '19mm',
                  opacity: 0.12,
                  pointerEvents: 'none'
                }}
              >
                {watermarkLogo ? (
                  <img
                    src={watermarkLogo}
                    alt="Watermark Logo"
                    style={{
                      maxWidth: isA4 ? '65%' : '70%',
                      maxHeight: isA4 ? '65%' : '70%',
                      width: 'auto',
                      height: 'auto',
                      objectFit: 'contain'
                    }}
                  />
                ) : (
                  <span style={{ fontSize: watermarkSize, fontWeight: 'bold', color: '#999999' }}>
                    {typeLabel.toUpperCase()}
                  </span>
                )}
              </div>

              <table className={`w-full text-left ${isA4 ? 'mb-0 border-collapse' : 'text-xs mb-0'}`} style={{ position: 'relative', zIndex: 1 }}>
                <thead className={isA4 ? 'bg-slate-100 a4-header-bg border-y-2 border-slate-200' : ''}>
                  <tr className={`uppercase font-bold ${isA4 ? 'text-slate-700 text-xs' : 'border-b border-slate-200'}`}>
                    <th className={`py-1 ${isA4 ? 'p-1.5' : 'w-1/2'}`}>Item Description</th>
                    <th className={`py-1 text-center ${isA4 ? 'p-1.5' : 'w-1/6'}`}>Qty</th>
                    <th className={`py-1 text-right ${isA4 ? 'p-1.5' : 'w-1/6'}`}>Unit Price</th>
                    <th className={`py-1 text-right ${isA4 ? 'p-1.5' : 'w-1/6'}`}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((item, index) => (
                    <tr key={`${pageIndex}-${index}`} className={`align-top ${isA4 ? 'border-b border-slate-100' : ''}`}>
                      <td className={`py-1 pr-1 ${isA4 ? 'p-1.5' : ''}`}>
                        <div className="font-bold text-slate-900">{showItemDescription ? item.productName : ''}</div>
                        <div className={`text-slate-500 ${isA4 ? 'text-[10px] mt-0.5' : 'text-[10px]'}`}>
                            {showItemDescription && item.name !== 'Standard' ? item.name : ''} 
                            {showItemSKU && item.sku ? ` • SKU: ${item.sku}` : ''} 
                            {showItemWarranty && item.warranty ? ` • Warranty: ${item.warranty}` : ''}
                        </div>
                      </td>
                      <td className={`py-1 text-center ${isA4 ? 'p-1.5' : ''}`}>{item.cartQuantity}</td>
                      <td className={`py-1 text-right ${isA4 ? 'p-1.5' : ''}`}>{formatMoney(item.salePrice)}</td>
                      <td className={`py-1 text-right font-bold ${isA4 ? 'p-1.5' : ''}`}>{formatMoney(item.salePrice * item.cartQuantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            {itemPages.length > 0 && (
              <div className="flex justify-end mb-2">
                <div className={`${isA4 ? 'w-1/2 lg:w-5/12' : 'w-3/4'} ${isA4 ? 'text-sm space-y-2' : 'text-xs space-y-1'}`}>
                  <div className="flex justify-between text-slate-600">
                      <span>Subtotal</span>
                      <span>{formatMoney(transaction.subtotal)}</span>
                  </div>
                   {showDiscounts && transaction.discount.value > 0 && (
                     <div className="flex justify-between text-slate-600">
                        <span>Discount</span>
                        <span>-{formatMoney(transaction.subtotal - (transaction.totalAmount - transaction.tax))}</span>
                    </div>
                   )}
                   {showTaxBreakdown && (
                   <div className="flex justify-between text-slate-600">
                       <span>Tax ({appSettings.pos.defaultTaxRate}%)</span>
                       <span>{formatMoney(transaction.tax)}</span>
                   </div>
                   )}
                  
                  {isA4 ? (
                      <div className="flex justify-between font-bold text-xl mt-2 pt-2 border-t-2 border-black">
                        <span>Total</span>
                        <span>{formatMoney(transaction.totalAmount)}</span>
                      </div>
                  ) : (
                      <>
                        <div className="double-line border-b-4 border-double border-slate-800 my-1"></div>
                        <div className="flex justify-between font-bold text-lg mt-1">
                            <span>TOTAL</span>
                            <span>{formatMoney(transaction.totalAmount)}</span>
                        </div>
                      </>
                  )}
                  
                  <div className="text-right text-xs text-slate-500 mt-1">
                      Payment Method: <span className="font-bold text-slate-700 uppercase">{transaction.paymentMethod}</span>
                  </div>
                </div>
              </div>
            )}
            
            {transaction.notes && (
                <div className={`mb-4 border border-black p-3 text-center uppercase ${isA4 ? 'text-sm bg-slate-50 rounded mx-auto max-w-2xl' : 'text-xs'}`}>
                  <span className="font-bold mr-2">Note:</span>{transaction.notes}
                </div>
            )}

            {/* Footer */}
            <div className={`text-center space-y-2 ${isA4 ? 'mt-auto pt-2 border-t border-slate-200' : 'mt-auto'}`}>
              {showBarcode && (
                <div className="flex flex-col items-center mt-2 print:mt-0">
                  <LazyBarcode value={transaction.id} format="CODE128" width={1} height={30} displayValue={false} />
                  <span className="text-[10px] font-mono mt-1 tracking-widest">{transaction.id}</span>
                </div>
              )}
              
              {receiptFooterMessage && <p className="text-sm font-bold">{receiptFooterMessage}</p>}
              
              {invoiceFooterText && <p className={`font-bold uppercase ${isA4 ? 'text-slate-800 text-lg' : 'text-sm'}`}>{invoiceFooterText}</p>}
              
              {showPromotionalMessage && promotionalMessage && (
                  <div className={`p-2 ${isA4 ? 'bg-yellow-50 border border-yellow-200 rounded' : 'bg-yellow-100 border border-yellow-300'}`}>
                      <p className="text-xs font-bold">{promotionalMessage}</p>
                  </div>
              )}
              
              {termsAndConditions && (
                  <p className={`${isA4 ? 'text-xs text-slate-500 max-w-lg mx-auto leading-relaxed' : 'text-[10px] px-2 leading-tight'}`}>{termsAndConditions}</p>
              )}
              
              {receiptFooterImage && (
                  <div className="mt-2">
                      <img 
                          src={receiptFooterImage} 
                          alt="Receipt Footer" 
                          className="w-full h-auto"
                      />
                  </div>
              )}
              
          <div className={`pt-2 mt-2 ${isA4 ? '' : 'border-t border-slate-200 print:border-black'}`}>
              <p className="text-[9px] uppercase font-bold tracking-widest text-slate-400 print:text-black">Powered by Vozz ERP</p>
          </div>
        </div>
      </div>
          ))}
        </div>
      )}
      
      {/* Thermal Receipt Bottom Edge (Visual only) */}
      {!isA4 && (
        <div className="absolute -bottom-2 left-0 w-full h-4 bg-white print:hidden transform rotate-180" style={{ clipPath: 'polygon(0 100%, 5% 0, 10% 100%, 15% 0, 20% 100%, 25% 0, 30% 100%, 35% 0, 40% 100%, 45% 0, 50% 100%, 55% 0, 60% 100%, 65% 0, 70% 100%, 75% 0, 80% 100%, 85% 0, 90% 100%, 95% 0, 100% 100%)' }}></div>
      )}
    </div>
  );
};

export default Invoice;
