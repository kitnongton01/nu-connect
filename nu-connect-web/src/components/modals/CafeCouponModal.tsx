import React, { useState } from 'react';
import { CheckCircle2, Coffee, MapPin, Ticket } from 'lucide-react';
import { MOCK_CAFE_COUPONS } from '../../data/mockCampusData';
import { soundEffects } from '../../services/soundEffects';
import { QrCodeSvg } from '../QrCodeSvg';
import { ModalShell } from './ModalShell';

interface CafeCouponModalProps {
  claimedCouponIds: string[];
  onClaimCoupon: (couponId: string) => void;
  onClose: () => void;
}

export const CafeCouponModal: React.FC<CafeCouponModalProps> = ({
  claimedCouponIds,
  onClaimCoupon,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<string>(MOCK_CAFE_COUPONS[0].id);
  const selectedCoupon =
    MOCK_CAFE_COUPONS.find((c) => c.id === selectedId) ?? MOCK_CAFE_COUPONS[0];
  const isClaimed = claimedCouponIds.includes(selectedCoupon.id);

  return (
    <ModalShell
      title="บูธคูปองคาเฟ่ท่าโพธิ์ (Tha Pho Cafe Booth)"
      subtitle="เลือกร้านพาร์ตเนอร์ใกล้ มน. และกดรับคูปองส่วนลดจำลองสำหรับชาว NU CONNECT"
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_280px]">
        {/* Store list */}
        <div className="space-y-2.5">
          {MOCK_CAFE_COUPONS.map((coupon) => {
            const active = coupon.id === selectedCoupon.id;
            const claimed = claimedCouponIds.includes(coupon.id);
            return (
              <button
                key={coupon.id}
                type="button"
                onClick={() => setSelectedId(coupon.id)}
                className={`flex w-full flex-col gap-1.5 rounded-2xl border p-3.5 text-left transition ${
                  active
                    ? 'border-orange-500 bg-orange-50/75 ring-1 ring-orange-400'
                    : 'border-white bg-white hover:bg-[#f7f2e9]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#50484b]">
                    <Coffee className="h-4 w-4 text-orange-500" />
                    {coupon.cafeName}
                  </span>
                  {claimed && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#e4f2e7] px-2 py-0.5 text-[11px] font-bold text-teal-800">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      รับแล้ว
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-lg bg-rose-100 px-2 py-0.5 font-bold text-rose-800">
                    {coupon.discountBadge}
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <MapPin className="h-3.5 w-3.5" />
                    {coupon.zoneLabel}
                  </span>
                </div>
                <p className="text-xs text-slate-600">{coupon.description}</p>
              </button>
            );
          })}
        </div>

        {/* Coupon Ticket & QR */}
        <div className="flex flex-col items-center justify-between rounded-2xl border border-dashed border-orange-300 bg-[#fffaf2]/60 p-4 text-center">
          <div className="w-full space-y-2">
            <h3 className="text-sm font-bold text-[#50484b]">{selectedCoupon.cafeName}</h3>
            <p className="text-xs font-bold text-orange-600">{selectedCoupon.discountBadge}</p>
          </div>

          <div className="my-3 flex flex-col items-center">
            {isClaimed ? (
              <>
                <QrCodeSvg value={selectedCoupon.code} size={148} />
                <div className="mt-2.5 rounded-[20px] border border-white bg-white px-3 py-1.5 font-mono text-sm font-extrabold tracking-wider text-[#50484b]">
                  {selectedCoupon.code}
                </div>
                <p className="mt-1 text-[11px] font-medium text-slate-600">
                  หมดอายุ: {selectedCoupon.expiresAt}
                </p>
              </>
            ) : (
              <div className="flex h-[180px] w-[180px] flex-col items-center justify-center rounded-2xl border border-white bg-white/80 p-4 text-slate-500">
                <Ticket className="mb-2 h-8 w-8 text-orange-400" />
                <p className="text-xs font-semibold text-[#655a5a]">
                  กดปุ่มด้านล่างเพื่อออก QR Code คูปอง
                </p>
              </div>
            )}
          </div>

          <div className="w-full space-y-2">
            <p className="text-[11px] leading-snug text-slate-600">{selectedCoupon.terms}</p>
            <button
              type="button"
              disabled={isClaimed}
              onClick={() => {
                soundEffects.playSuccess();
                onClaimCoupon(selectedCoupon.id);
              }}
              className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[20px] px-4 text-xs font-bold transition ${
                isClaimed
                  ? 'cursor-default border border-teal-300 bg-[#e4f2e7] text-teal-800'
                  : 'bg-[#d26488] text-white shadow hover:bg-[#b95076] active:scale-95'
              }`}
            >
              {isClaimed ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>บันทึกคูปองแล้ว</span>
                </>
              ) : (
                <>
                  <Ticket className="h-4 w-4" />
                  <span>กดรับคูปองส่วนลด</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
