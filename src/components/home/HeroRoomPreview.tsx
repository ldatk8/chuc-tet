'use client';

import Image from 'next/image';

export function HeroRoomPreview() {
  return (
    <div className="tet-glass animate-fade-up relative overflow-hidden rounded-[1.75rem] border-[#f5c16c]/35 p-2 shadow-[0_24px_70px_rgba(0,0,0,0.52)] sm:rounded-[2rem]">
      {/* Exact 16:9 matching preview-room-v2.jpg (1344x756) for zero cropping and crisp display */}
      <div className="relative aspect-video w-full overflow-hidden rounded-[1.35rem] bg-[#190b12] sm:rounded-[1.5rem]">
        <Image
          src="/preview-room-v2.jpg"
          alt="Minh họa gian phòng khách Tết Sum Vầy ấm cúng khi đầy ắp lời chúc"
          fill
          quality={95}
          preload
          fetchPriority="high"
          sizes="(max-width: 1024px) 100vw, 60vw"
          className="object-cover object-center"
        />
      </div>
    </div>
  );
}
