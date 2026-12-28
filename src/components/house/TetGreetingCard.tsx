'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import { getCardTemplateMeta, type CardTemplateId } from '@/lib/card-templates';

interface TetGreetingCardProps {
  templateId: CardTemplateId;
  /** Recipient line, e.g. house title ("Nhà Tết của Minh Anh") */
  recipient?: string;
  /** Main greeting wish message */
  message?: string;
  /** Sender signature at bottom of the scroll */
  senderName?: string;
  /** Optional custom overlay inside the card's blank writing area (e.g. time-lock countdown) */
  overlay?: ReactNode;
  /** Image loading priority */
  priority?: boolean;
  /** Next.js Image sizes attribute */
  sizes?: string;
  /** Extra classes on the outer 9:16 card container */
  className?: string;
}

/**
 * Computes proportional typography size in container-width units (cqw) based on
 * BOTH message length (including line breaks) and the template's parchment area.
 * Ensures zero text drift or awkward clipping across 320px phones to desktop modals.
 */
function computeMessageFontCqw(
  message: string,
  boxWidthPct: number,
  boxHeightPct: number
): { fontSizeCqw: number; lineHeight: number } {
  const trimmed = message.trim();
  const explicitLines = trimmed.split(/\r?\n/).length;
  // Treat each line break like ~28 extra characters of vertical demand
  const effectiveLength = Math.max(
    trimmed.length,
    trimmed.length + (explicitLines - 1) * 28
  );

  // Normalize against a roomy reference card (thiep-01: 66 * 38 = 2508)
  const area = Math.max(900, boxWidthPct * boxHeightPct);
  const density = effectiveLength / (area / 2508);

  if (density <= 45) return { fontSizeCqw: 5.0, lineHeight: 1.48 };
  if (density <= 90) return { fontSizeCqw: 4.35, lineHeight: 1.44 };
  if (density <= 145) return { fontSizeCqw: 3.85, lineHeight: 1.4 };
  if (density <= 215) return { fontSizeCqw: 3.4, lineHeight: 1.38 };
  if (density <= 300) return { fontSizeCqw: 3.05, lineHeight: 1.35 };
  if (density <= 400) return { fontSizeCqw: 2.75, lineHeight: 1.32 };
  return { fontSizeCqw: 2.5, lineHeight: 1.3 };
}

export function TetGreetingCard({
  templateId,
  recipient,
  message = '',
  senderName = '',
  overlay,
  priority = false,
  sizes = '(max-width: 640px) 82vw, 340px',
  className = '',
}: TetGreetingCardProps) {
  const meta = getCardTemplateMeta(templateId);
  const { fontSizeCqw, lineHeight } = computeMessageFontCqw(
    message,
    meta.textBox.width,
    meta.textBox.height
  );

  // Scale header & signature proportionally to box height so short banners stay balanced
  const isCompactBox = meta.textBox.height < 26;
  const headerCqw = isCompactBox ? 3.2 : 3.6;
  const signatureCqw = isCompactBox ? 3.35 : 3.8;

  return (
    <div
      className={`relative aspect-[9/16] w-full overflow-hidden rounded-2xl shadow-[0_18px_48px_rgba(0,0,0,0.5)] ${className}`}
      style={{ containerType: 'inline-size' }}
    >
      <Image
        src={meta.imageSrc}
        alt={`Mẫu thiệp ${meta.name}`}
        fill
        priority={priority}
        sizes={sizes}
        draggable={false}
        className="pointer-events-none select-none object-fill"
      />

      <div
        className="absolute flex flex-col overflow-hidden"
        style={{
          left: `${meta.textBox.left}%`,
          top: `${meta.textBox.top}%`,
          width: `${meta.textBox.width}%`,
          height: `${meta.textBox.height}%`,
          padding: '2.6% 3.5%',
          color: meta.inkColor,
        }}
      >
        {overlay ? (
          <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto text-center">
            {overlay}
          </div>
        ) : (
          <div className="flex h-full w-full flex-col justify-between gap-[2.2%]">
            {recipient && (
              <div className="shrink-0 text-center">
                <p
                  className="line-clamp-1 font-serif font-bold italic"
                  style={{
                    color: meta.inkAccent,
                    fontSize: `${headerCqw}cqw`,
                    lineHeight: 1.25,
                  }}
                >
                  Thân gửi {recipient},
                </p>
                <div
                  className="mx-auto mt-[1.8%] h-px w-[40%]"
                  style={{ backgroundColor: meta.inkDivider }}
                  aria-hidden="true"
                />
              </div>
            )}

            <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto py-[1%]">
              <p
                className="w-full whitespace-pre-wrap break-words text-center font-sans font-medium"
                style={{
                  color: meta.inkColor,
                  fontSize: `${fontSizeCqw}cqw`,
                  lineHeight,
                }}
              >
                {message}
              </p>
            </div>

            {senderName && (
              <div className="shrink-0 text-right">
                <div
                  className="mb-[1.8%] ml-auto h-px w-[32%]"
                  style={{ backgroundColor: meta.inkDivider }}
                  aria-hidden="true"
                />
                <p
                  className="truncate font-serif font-bold italic"
                  style={{
                    color: meta.inkAccent,
                    fontSize: `${signatureCqw}cqw`,
                    lineHeight: 1.25,
                  }}
                >
                  — {senderName}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
