# Hệ thống Quản lý Gia Đình Phật Tử Chính Phước

Ứng dụng web quản lý toàn diện cơ cấu tổ chức, nhân sự (Huynh trưởng, Đoàn sinh), điều chuyển ngành/đội, bổ nhiệm chức vụ, hoạt động sinh hoạt, điểm danh (thủ công & mã QR qua Camera), báo cáo thống kê và phân quyền RBAC cho **GĐPT Chính Phước**.

---

## Công nghệ sử dụng

- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`), React Router 7, Lucide React, `qrcode.react`, `jsqr`
- **Backend**: Next.js 15 (App Router API), TypeScript, Prisma ORM 6, `jose` (JWT HS256), `bcryptjs`, `zod`, Vitest
- **Database**: MySQL (`mygdptchinhphuoc`)

---

## Cấu trúc dự án

```text
MyGĐPTChinhPhuoc/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma          # Prisma schema (MySQL)
│   │   └── seed.ts                # Dữ liệu mẫu đơn vị, 5 ngành, 20 đội, chức vụ, tài khoản
│   ├── src/
│   │   ├── app/api/v1/            # REST API endpoints (auth, users, organizations, branches, teams, ...)
│   │   │   └── attendances/qr/    # Tạo mã QR & điểm danh qua QR
│   │   ├── common/
│   │   │   ├── decorators/        # Audit log helper
│   │   │   ├── filters/           # Chuẩn hóa lỗi API
│   │   │   ├── guards/            # JWT auth & RBAC scope guards
│   │   │   ├── utils/username.ts  # Tạo username (tên + chữ cái đầu họ đệm)
│   │   │   └── validators/        # Zod schemas
│   │   ├── config/                # JWT & constants
│   │   ├── lib/prisma.ts          # PrismaClient singleton
│   │   └── modules/               # Business logic theo từng module
│   ├── tests/                     # Vitest unit/integration tests
│   ├── .env.example
│   └── package.json
│
└── frontend/
    ├── public/assets/image/       # Logo & hình ảnh
    ├── src/
    │   ├── app/                   # App.tsx & router.tsx
    │   ├── components/ui/         # Card, Modal, PageHeader, StatCard, Badge, QrScannerModal
    │   ├── features/
    │   │   ├── activities/        # Hoạt động sinh hoạt
    │   │   ├── attendance/        # Điểm danh & tạo/quét mã QR
    │   │   ├── auth/              # Đăng nhập & redirect sau khi quét QR
    │   │   ├── dashboard/         # Bảng điều khiển tổng quan
    │   │   ├── doan-sinh/         # Quản lý Đoàn sinh & chức vụ trong Đội
    │   │   ├── huynh-truong/      # Quản lý Huynh trưởng
    │   │   ├── memberships/       # Chuyển ngành / chuyển đội
    │   │   ├── organization/      # Sơ đồ tổ chức, Ngành, Đội
    │   │   ├── positions/         # Bổ nhiệm & miễn nhiệm chức vụ
    │   │   ├── profile/           # Hồ sơ cá nhân & đổi mật khẩu
    │   │   ├── reports/           # Báo cáo & thống kê
    │   │   └── users/             # Tài khoản RBAC & nhật ký hệ thống
    │   ├── layouts/AdminLayout.tsx
    │   ├── services/api.ts
    │   ├── styles/index.css
    │   └── utils/roles.ts         # Phân quyền menu & route theo vai trò
    ├── .env.example
    └── package.json
```

---

## Tính năng & Phân quyền chính

### 1. Phân quyền truy cập theo vai trò (RBAC)
- **Quản trị viên (`ADMIN`)**: Toàn quyền tất cả chức năng, quản lý tài khoản & nhật ký hệ thống.
- **Huynh trưởng (`BAN_THUONG_VU`, `DOAN_TRUONG`, `DOAN_PHO`, `PHU_TRACH_DOI`)**: Truy cập `Sơ đồ tổ chức`, `Quản lý Ngành`, `Quản lý Đội`, `Huynh trưởng`, `Đoàn sinh`, `Chuyển ngành / đội`, `Hoạt động sinh hoạt`, `Điểm danh`, `Hồ sơ cá nhân`.
- **Đoàn sinh (`DOAN_SINH`)**: Chỉ xem `Đoàn sinh`, `Chuyển ngành / đội`, `Hoạt động sinh hoạt` (**chỉ xem, không tạo/sửa/xóa**), `Điểm danh` (chỉ xem của bản thân + tự điểm danh bằng QR), `Hồ sơ cá nhân`.

### 2. Điểm danh bằng mã QR & Camera
- Từ cấp **Đoàn phó (`DOAN_PHO`) trở lên** được tạo mã QR điểm danh cho từng hoạt động (thời hạn tối đa **15 phút**, có đồng hồ đếm ngược và nút sao chép link) và quản lý danh sách điểm danh trong phạm vi ngành mình phụ trách.
- **Đoàn sinh** chỉ xem được trạng thái điểm danh của chính mình; có thể mở **Camera quét QR** trực tiếp trên trình duyệt (`Desktop`, `Tablet`, `Mobile` qua `jsqr`) hoặc mở đường dẫn `?qr=...` để tự điểm danh.

### 3. Tự động tạo Username & Đồng bộ chức vụ
- Khi thêm mới Huynh trưởng / Đoàn sinh, hệ thống tự sinh `username` theo quy tắc **tên + chữ cái đầu của họ và tên đệm** (ví dụ: `Trần Đức Minh` → `minhtd`). Nếu trùng sẽ tự thêm số thứ tự từ `2` (`minhtd2`, `minhtd3`, ...).
- Cập nhật **Chức vụ trong Đội** của Đoàn sinh (*Đầu đàn / Tứ đàn / Đội trưởng / Đội phó / Chúng trưởng / Chúng phó*) sẽ đồng bộ trực tiếp với bảng **Quản lý Đội**.

### 4. Giao diện Responsive (Desktop / Tablet / Mobile)
- Sidebar dạng drawer trên Tablet/Mobile, bảng dữ liệu cuộn ngang mượt (`overflow-x-auto`), tự động khóa auto-zoom khi chạm ô nhập liệu trên Mobile/Tablet (`font-size: 16px` dưới `1023px`) nhưng vẫn cho phép người dùng chủ động pinch-to-zoom.

---

## Hướng dẫn cài đặt & chạy Local

### Yêu cầu
- Node.js >= 20
- MySQL / MariaDB (ví dụ XAMPP chạy tại `localhost:3306`)

### 1. Backend (Port `3001`)
```bash
cd backend
npm install
```
Tạo file `backend/.env` từ `backend/.env.example`:
```env
DATABASE_URL="mysql://root@localhost:3306/mygdptchinhphuoc"
JWT_SECRET="gdpt-chinh-phuoc-secret-key-2026-change-in-production"
CORS_ORIGIN="http://localhost:5173"
```
Khởi tạo Prisma Client, đẩy schema và chạy server:
```bash
npx prisma generate
npx prisma db push
# (Tùy chọn nếu DB trống) npm run db:seed
npm run dev
```

### 2. Frontend (Port `5173`)
```bash
cd frontend
npm install
npm run dev
```
Truy cập `http://localhost:5173` (Vite tự proxy `/api` về `http://localhost:3001`).

### Kiểm thử & Build
```bash
# Backend
cd backend
npx tsc --noEmit
npx vitest run tests/username.test.ts

# Frontend
cd frontend
npm run build
```

---

## Cấu trúc nhánh Git theo Module

- `main`: Nhánh tích hợp chính thức (đã merge đầy đủ các module).
- `chore/mysql-config`: Cấu hình Prisma & `.env.example` cho MySQL.
- `feat/username-generation`: Tạo username từ họ tên + xử lý trùng số thứ tự + unit test.
- `feat/attendance-qr-camera`: Điểm danh QR tối đa 15 phút, phân quyền theo vai trò, camera quét QR.
- `feat/rbac-navigation`: Phân quyền menu/route cho Đoàn sinh & Huynh trưởng, khóa tạo/sửa/xóa ở trang Hoạt động cho Đoàn sinh.
- `feat/doan-sinh-positions`: Bổ sung cập nhật chức vụ Đoàn sinh đồng bộ với trang Đội.
- `feat/responsive-ui`: Tối ưu Responsive Desktop/Tablet/Mobile, khóa auto-zoom mobile, giãn card hồ sơ cá nhân.

---

## Releases

### v1.1.0 (2026-12-18)
- **Điểm danh QR & Camera**: Thêm tạo mã QR thời hạn tối đa 15 phút cho cấp Đoàn phó trở lên, đếm ngược hết hạn, tự điểm danh qua `?qr=...` hoặc Camera (`QrScannerModal` + `jsqr`), và phân quyền Đoàn sinh chỉ xem điểm danh cá nhân.
- **Username theo họ tên**: Tự động sinh username theo `tên + chữ cái đầu họ và tên đệm` (kèm hậu tố tăng dần từ `2` khi trùng), chuyển đổi 25 tài khoản `ds*`/`ht*` hiện có.
- **Phân quyền RBAC**: Giới hạn menu & route cho vai trò Đoàn sinh (chỉ xem Hoạt động) và Huynh trưởng.
- **Đồng bộ chức vụ Đội**: Thêm chọn chức vụ trong Đội khi thêm/cập nhật Đoàn sinh, đồng bộ trực tiếp sang trang Quản lý Đội.
- **Responsive & UI**: Tối ưu hiển thị Desktop/Tablet/Mobile, khóa auto-zoom input trên Mobile/Tablet, mở rộng card thông tin ở Hồ sơ cá nhân.
- **Database**: Chuyển cấu hình kết nối sang MySQL local (`mygdptchinhphuoc`).

### v1.0.0
- Phiên bản đầu tiên: Quản lý đơn vị, 5 ngành, 20 đội, Huynh trưởng, Đoàn sinh, chuyển ngành/đội, bổ nhiệm chức vụ, hoạt động sinh hoạt, điểm danh, báo cáo, tài khoản RBAC, nhật ký hệ thống và hồ sơ cá nhân.
