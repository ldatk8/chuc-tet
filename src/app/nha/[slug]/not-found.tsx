import Link from 'next/link';

export default function HouseNotFound() {
  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-[#1c0d14] px-4 py-12 text-center">
      <div className="tet-glass animate-fade-up w-full max-w-md rounded-3xl p-8">
        <div className="animate-float mb-4 text-5xl" aria-hidden="true">
          🏮
        </div>
        <p className="mb-1 text-xs font-semibold tracking-[0.2em] text-[#ffd98a] uppercase">
          404 • Không tìm thấy
        </p>
        <h1 className="font-serif text-2xl font-bold text-[#fff6e5]">
          Gian phòng Tết này chưa mở cửa
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#dfc7cc]">
          Có thể đường dẫn bị nhập thiếu hoặc nhà này không tồn tại. Bạn kiểm
          tra lại link hoặc tự tạo một Nhà Tết mới cho riêng mình nhé!
        </p>
        <Link
          href="/"
          className="tet-btn-primary mt-6 inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold"
        >
          <span>Về trang chủ & Tạo Nhà Tết</span>
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </div>
  );
}
