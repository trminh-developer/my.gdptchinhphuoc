export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "GĐPT Chính Phước API",
    version: "1.0.0",
    description:
      "Hệ thống API quản lý Gia Đình Phật Tử Chính Phước. Sử dụng nút **Authorize** và dán JWT token (lấy từ `POST /api/v1/auth/login`) hoặc đăng nhập trực tiếp qua `/api/v1/auth/login` (tự động lưu cookie `gdpt_token`).",
  },
  servers: [
    { url: "/", description: "Current server" },
    { url: "http://localhost:3001", description: "Local Backend (port 3001)" },
  ],
  tags: [
    { name: "Auth", description: "Xác thực & phiên đăng nhập" },
    { name: "Organizations", description: "Thông tin đơn vị GĐPT" },
    { name: "Branches", description: "Ngành sinh hoạt" },
    { name: "Teams", description: "Đội / Chúng / Đàn" },
    { name: "HuynhTruongs", description: "Quản lý Huynh trưởng" },
    { name: "DoanSinhs", description: "Quản lý Đoàn sinh" },
    { name: "Memberships", description: "Lịch sử sinh hoạt & điều chuyển đội/ngành" },
    { name: "Positions", description: "Chức vụ & bổ nhiệm / miễn nhiệm" },
    { name: "Activities", description: "Hoạt động & sự kiện" },
    { name: "Attendances", description: "Điểm danh hoạt động" },
    { name: "Users", description: "Tài khoản & phân quyền" },
    { name: "AuditLogs", description: "Nhật ký hệ thống" },
    { name: "Reports", description: "Báo cáo & thống kê" },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        description: "Nhập JWT token lấy từ response `data.token` của API `/api/v1/auth/login`",
      },
    },
    schemas: {
      ErrorResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: false },
          error: {
            type: "object",
            properties: {
              code: { type: "string", example: "UNAUTHORIZED" },
              message: { type: "string", example: "Vui lòng đăng nhập để tiếp tục." },
            },
          },
        },
      },
      LoginRequest: {
        type: "object",
        required: ["password"],
        properties: {
          username: {
            type: "string",
            example: "admin",
            description: "Tên đăng nhập hoặc email liên kết tài khoản",
          },
          email: {
            type: "string",
            format: "email",
            description: "Email liên kết tài khoản (có thể truyền thay cho username)",
          },
          password: { type: "string", format: "password", example: "admin123" },
        },
      },
      HuynhTruongInput: {
        type: "object",
        required: ["code", "fullName"],
        properties: {
          code: { type: "string", example: "HT001" },
          fullName: { type: "string", example: "Nguyễn Văn A" },
          phapDanh: { type: "string", nullable: true, example: "Nguyên Minh" },
          dateOfBirth: { type: "string", format: "date", nullable: true, example: "1995-05-15" },
          gender: { type: "string", enum: ["MALE", "FEMALE", "OTHER"], default: "OTHER" },
          phone: { type: "string", nullable: true, example: "0901234567" },
          email: { type: "string", format: "email", nullable: true },
          address: { type: "string", nullable: true },
          branchId: { type: "string", nullable: true },
          status: { type: "string", enum: ["ACTIVE", "PAUSED", "INACTIVE"], default: "ACTIVE" },
          joinDate: { type: "string", format: "date", nullable: true },
          notes: { type: "string", nullable: true },
        },
      },
      DoanSinhInput: {
        type: "object",
        required: ["code", "fullName", "currentBranchId"],
        properties: {
          code: { type: "string", example: "DS001" },
          fullName: { type: "string", example: "Trần Thị B" },
          phapDanh: { type: "string", nullable: true, example: "Diệu Hạnh" },
          dateOfBirth: { type: "string", format: "date", nullable: true, example: "2012-08-20" },
          gender: { type: "string", enum: ["MALE", "FEMALE", "OTHER"], default: "OTHER" },
          phone: { type: "string", nullable: true },
          email: { type: "string", format: "email", nullable: true },
          address: { type: "string", nullable: true },
          currentBranchId: { type: "string" },
          currentTeamId: { type: "string", nullable: true },
          joinDate: { type: "string", format: "date", nullable: true },
          status: { type: "string", enum: ["ACTIVE", "PAUSED", "TRANSFERRED", "LEFT"], default: "ACTIVE" },
          notes: { type: "string", nullable: true },
        },
      },
      DoanSinhUpdateInput: {
        type: "object",
        properties: {
          fullName: { type: "string" },
          phapDanh: { type: "string", nullable: true },
          dateOfBirth: { type: "string", format: "date", nullable: true },
          gender: { type: "string", enum: ["MALE", "FEMALE", "OTHER"] },
          phone: { type: "string", nullable: true },
          email: { type: "string", format: "email", nullable: true },
          address: { type: "string", nullable: true },
          status: { type: "string", enum: ["ACTIVE", "PAUSED", "TRANSFERRED", "LEFT"] },
          notes: { type: "string", nullable: true },
          statusChangeReason: { type: "string" },
        },
      },
      TransferTeamInput: {
        type: "object",
        required: ["doanSinhId", "newTeamId"],
        properties: {
          doanSinhId: { type: "string" },
          newTeamId: { type: "string" },
          transferDate: { type: "string", format: "date" },
          reason: { type: "string" },
        },
      },
      TransferBranchInput: {
        type: "object",
        required: ["doanSinhId", "newBranchId", "newTeamId"],
        properties: {
          doanSinhId: { type: "string" },
          newBranchId: { type: "string" },
          newTeamId: { type: "string" },
          transferDate: { type: "string", format: "date" },
          reason: { type: "string" },
        },
      },
      AssignPositionInput: {
        type: "object",
        required: ["personId", "positionId", "scopeType", "startDate"],
        properties: {
          personId: { type: "string" },
          positionId: { type: "string" },
          scopeType: { type: "string", enum: ["UNIT", "BRANCH", "TEAM"] },
          organizationId: { type: "string", nullable: true },
          branchId: { type: "string", nullable: true },
          teamId: { type: "string", nullable: true },
          startDate: { type: "string", format: "date", example: "2026-01-01" },
          endDate: { type: "string", format: "date", nullable: true },
          note: { type: "string", nullable: true },
        },
      },
      EndPositionInput: {
        type: "object",
        required: ["endDate"],
        properties: {
          endDate: { type: "string", format: "date", example: "2026-12-31" },
          note: { type: "string", nullable: true },
        },
      },
      ActivityInput: {
        type: "object",
        required: ["code", "title", "scopeType", "startTime"],
        properties: {
          code: { type: "string", example: "HD2026-01" },
          title: { type: "string", example: "Sinh hoạt chủ nhật" },
          description: { type: "string", nullable: true },
          scopeType: { type: "string", enum: ["UNIT", "BRANCH", "TEAM"] },
          organizationId: { type: "string", nullable: true },
          branchId: { type: "string", nullable: true },
          teamId: { type: "string", nullable: true },
          startTime: { type: "string", format: "date-time", example: "2026-12-13T08:00:00.000Z" },
          endTime: { type: "string", format: "date-time", nullable: true },
          location: { type: "string", nullable: true, example: "Chùa Chính Phước" },
          picPersonId: { type: "string", nullable: true },
          status: { type: "string", enum: ["PLANNED", "ONGOING", "COMPLETED", "CANCELLED"], default: "PLANNED" },
        },
      },
      BatchAttendanceInput: {
        type: "object",
        required: ["activityId", "records"],
        properties: {
          activityId: { type: "string" },
          records: {
            type: "array",
            minItems: 1,
            items: {
              type: "object",
              required: ["doanSinhId", "status"],
              properties: {
                doanSinhId: { type: "string" },
                status: {
                  type: "string",
                  enum: ["PRESENT", "EXCUSED_ABSENT", "UNEXCUSED_ABSENT", "LATE", "UNMARKED"],
                },
                reason: { type: "string", nullable: true },
              },
            },
          },
        },
      },
      CreateUserInput: {
        type: "object",
        required: ["username", "password", "fullName", "role"],
        properties: {
          username: { type: "string", minLength: 3 },
          password: { type: "string", minLength: 6 },
          fullName: { type: "string" },
          role: {
            type: "string",
            enum: ["ADMIN", "GIA_TRUONG", "BAN_THUONG_VU", "DOAN_TRUONG", "DOAN_PHO", "PHU_TRACH_DOI", "DOAN_SINH"],
          },
          branchId: { type: "string", nullable: true },
          teamId: { type: "string", nullable: true },
          personId: { type: "string", nullable: true },
          isActive: { type: "boolean", default: true },
        },
      },
      UpdateUserInput: {
        type: "object",
        properties: {
          fullName: { type: "string" },
          password: { type: "string", minLength: 6 },
          role: {
            type: "string",
            enum: ["ADMIN", "GIA_TRUONG", "BAN_THUONG_VU", "DOAN_TRUONG", "DOAN_PHO", "PHU_TRACH_DOI", "DOAN_SINH"],
          },
          branchId: { type: "string", nullable: true },
          teamId: { type: "string", nullable: true },
          isActive: { type: "boolean" },
        },
      },
    },
  },
  security: [{ BearerAuth: [] }],
  paths: {
    "/api/v1/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Đăng nhập hệ thống",
        security: [],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/LoginRequest" } } },
        },
        responses: {
          "200": { description: "Đăng nhập thành công, trả về JWT token & thông tin user" },
          "401": { description: "Sai tài khoản hoặc mật khẩu" },
        },
      },
    },
    "/api/v1/auth/logout": {
      post: {
        tags: ["Auth"],
        summary: "Đăng xuất (xóa cookie gdpt_token)",
        security: [],
        responses: { "200": { description: "Đã đăng xuất" } },
      },
    },
    "/api/v1/auth/me": {
      get: {
        tags: ["Auth"],
        summary: "Lấy thông tin hồ sơ người dùng hiện tại",
        responses: {
          "200": { description: "Thông tin hồ sơ tài khoản đang đăng nhập" },
          "401": { description: "Chưa đăng nhập hoặc token hết hạn" },
        },
      },
      patch: {
        tags: ["Auth"],
        summary: "Cập nhật hồ sơ cá nhân của người dùng hiện tại",
        responses: {
          "200": { description: "Hồ sơ sau khi cập nhật" },
          "400": { description: "Dữ liệu không hợp lệ" },
          "401": { description: "Chưa đăng nhập hoặc token hết hạn" },
        },
      },
    },
    "/api/v1/auth/change-password": {
      post: {
        tags: ["Auth"],
        summary: "Đổi mật khẩu tài khoản hiện tại",
        responses: {
          "200": { description: "Đổi mật khẩu thành công" },
          "400": { description: "Mật khẩu hiện tại sai hoặc mật khẩu mới không hợp lệ" },
          "401": { description: "Chưa đăng nhập" },
        },
      },
    },
    "/api/v1/organizations": {
      get: {
        tags: ["Organizations"],
        summary: "Lấy thông tin tổng quan đơn vị",
        responses: { "200": { description: "Thông tin đơn vị và ban điều hành" } },
      },
    },
    "/api/v1/branches": {
      get: {
        tags: ["Branches"],
        summary: "Danh sách ngành sinh hoạt",
        responses: { "200": { description: "Danh sách 5 ngành" } },
      },
    },
    "/api/v1/teams": {
      get: {
        tags: ["Teams"],
        summary: "Danh sách đội / chúng / đàn",
        parameters: [
          { name: "branchId", in: "query", schema: { type: "string" }, description: "Lọc theo ngành" },
        ],
        responses: { "200": { description: "Danh sách đội" } },
      },
    },
    "/api/v1/huynh-truongs": {
      get: {
        tags: ["HuynhTruongs"],
        summary: "Danh sách Huynh trưởng",
        parameters: [
          { name: "search", in: "query", schema: { type: "string" } },
          { name: "branchId", in: "query", schema: { type: "string" } },
          { name: "status", in: "query", schema: { type: "string", enum: ["ACTIVE", "PAUSED", "INACTIVE"] } },
        ],
        responses: { "200": { description: "Danh sách Huynh trưởng" } },
      },
      post: {
        tags: ["HuynhTruongs"],
        summary: "Tạo hồ sơ Huynh trưởng",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/HuynhTruongInput" } } },
        },
        responses: {
          "201": { description: "Tạo thành công" },
          "409": { description: "Trùng mã Huynh trưởng" },
        },
      },
    },
    "/api/v1/huynh-truongs/{id}": {
      get: {
        tags: ["HuynhTruongs"],
        summary: "Chi tiết Huynh trưởng",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Chi tiết hồ sơ" }, "404": { description: "Không tìm thấy" } },
      },
      patch: {
        tags: ["HuynhTruongs"],
        summary: "Cập nhật Huynh trưởng",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/HuynhTruongInput" } } },
        },
        responses: { "200": { description: "Cập nhật thành công" } },
      },
      delete: {
        tags: ["HuynhTruongs"],
        summary: "Xóa Huynh trưởng",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Đã xóa" }, "409": { description: "Đã có lịch sử chức vụ/hoạt động" } },
      },
    },
    "/api/v1/doan-sinhs": {
      get: {
        tags: ["DoanSinhs"],
        summary: "Danh sách Đoàn sinh",
        parameters: [
          { name: "search", in: "query", schema: { type: "string" } },
          { name: "branchId", in: "query", schema: { type: "string" } },
          { name: "teamId", in: "query", schema: { type: "string" } },
          { name: "status", in: "query", schema: { type: "string", enum: ["ACTIVE", "PAUSED", "TRANSFERRED", "LEFT"] } },
        ],
        responses: { "200": { description: "Danh sách Đoàn sinh" } },
      },
      post: {
        tags: ["DoanSinhs"],
        summary: "Tạo hồ sơ Đoàn sinh",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/DoanSinhInput" } } },
        },
        responses: { "201": { description: "Tạo thành công" } },
      },
    },
    "/api/v1/doan-sinhs/{id}": {
      get: {
        tags: ["DoanSinhs"],
        summary: "Chi tiết Đoàn sinh",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Chi tiết hồ sơ" } },
      },
      patch: {
        tags: ["DoanSinhs"],
        summary: "Cập nhật Đoàn sinh",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/DoanSinhUpdateInput" } } },
        },
        responses: { "200": { description: "Cập nhật thành công" } },
      },
      delete: {
        tags: ["DoanSinhs"],
        summary: "Xóa Đoàn sinh",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Đã xóa" }, "409": { description: "Đã có lịch sử sinh hoạt" } },
      },
    },
    "/api/v1/memberships": {
      get: {
        tags: ["Memberships"],
        summary: "Lịch sử sinh hoạt / điều chuyển",
        parameters: [
          { name: "doanSinhId", in: "query", schema: { type: "string" } },
          { name: "branchId", in: "query", schema: { type: "string" } },
        ],
        responses: { "200": { description: "Danh sách lịch sử" } },
      },
    },
    "/api/v1/memberships/transfer-team": {
      post: {
        tags: ["Memberships"],
        summary: "Chuyển đội trong cùng ngành",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/TransferTeamInput" } } },
        },
        responses: { "200": { description: "Chuyển đội thành công" } },
      },
    },
    "/api/v1/memberships/transfer-branch": {
      post: {
        tags: ["Memberships"],
        summary: "Chuyển ngành cho Đoàn sinh",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/TransferBranchInput" } } },
        },
        responses: { "200": { description: "Chuyển ngành thành công" } },
      },
    },
    "/api/v1/positions": {
      get: {
        tags: ["Positions"],
        summary: "Danh mục chức vụ",
        parameters: [
          { name: "scopeType", in: "query", schema: { type: "string", enum: ["UNIT", "BRANCH", "TEAM"] } },
          { name: "branchId", in: "query", schema: { type: "string" } },
        ],
        responses: { "200": { description: "Danh mục chức vụ" } },
      },
    },
    "/api/v1/positions/assignments": {
      get: {
        tags: ["Positions"],
        summary: "Danh sách phân công chức vụ",
        parameters: [
          { name: "status", in: "query", schema: { type: "string", enum: ["ACTIVE", "ENDED"] } },
          { name: "branchId", in: "query", schema: { type: "string" } },
          { name: "teamId", in: "query", schema: { type: "string" } },
          { name: "personId", in: "query", schema: { type: "string" } },
        ],
        responses: { "200": { description: "Danh sách phân công" } },
      },
      post: {
        tags: ["Positions"],
        summary: "Bổ nhiệm chức vụ",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/AssignPositionInput" } } },
        },
        responses: { "201": { description: "Bổ nhiệm thành công" } },
      },
    },
    "/api/v1/positions/assignments/{id}/end": {
      post: {
        tags: ["Positions"],
        summary: "Miễn nhiệm / kết thúc chức vụ",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/EndPositionInput" } } },
        },
        responses: { "200": { description: "Đã kết thúc phân công" } },
      },
    },
    "/api/v1/activities": {
      get: {
        tags: ["Activities"],
        summary: "Danh sách hoạt động",
        parameters: [
          { name: "branchId", in: "query", schema: { type: "string" } },
          { name: "status", in: "query", schema: { type: "string", enum: ["PLANNED", "ONGOING", "COMPLETED", "CANCELLED"] } },
        ],
        responses: { "200": { description: "Danh sách hoạt động" } },
      },
      post: {
        tags: ["Activities"],
        summary: "Tạo hoạt động mới",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/ActivityInput" } } },
        },
        responses: { "201": { description: "Tạo thành công" } },
      },
    },
    "/api/v1/activities/{id}": {
      patch: {
        tags: ["Activities"],
        summary: "Cập nhật hoạt động",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/ActivityInput" } } },
        },
        responses: { "200": { description: "Cập nhật thành công" } },
      },
      delete: {
        tags: ["Activities"],
        summary: "Xóa hoạt động",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Đã xóa" } },
      },
    },
    "/api/v1/attendances": {
      get: {
        tags: ["Attendances"],
        summary: "Lấy danh sách điểm danh theo hoạt động",
        parameters: [
          { name: "activityId", in: "query", required: true, schema: { type: "string" } },
          { name: "branchId", in: "query", schema: { type: "string" } },
        ],
        responses: { "200": { description: "Danh sách điểm danh" } },
      },
      post: {
        tags: ["Attendances"],
        summary: "Lưu điểm danh hàng loạt",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/BatchAttendanceInput" } } },
        },
        responses: { "200": { description: "Lưu điểm danh thành công" } },
      },
    },
    "/api/v1/users": {
      get: {
        tags: ["Users"],
        summary: "Danh sách tài khoản (ADMIN / BAN_THUONG_VU)",
        responses: { "200": { description: "Danh sách tài khoản" } },
      },
      post: {
        tags: ["Users"],
        summary: "Tạo tài khoản mới (ADMIN)",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/CreateUserInput" } } },
        },
        responses: { "201": { description: "Tạo thành công" } },
      },
    },
    "/api/v1/users/{id}": {
      patch: {
        tags: ["Users"],
        summary: "Cập nhật / khóa / mở khóa tài khoản (chỉ ADMIN, không khóa ADMIN)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/UpdateUserInput" } } },
        },
        responses: {
          "200": { description: "Cập nhật thành công" },
          "403": { description: "Không có quyền hoặc thao tác lên tài khoản ADMIN" },
        },
      },
      delete: {
        tags: ["Users"],
        summary: "Xóa tài khoản user khác (chỉ ADMIN, không xóa ADMIN)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Đã xóa tài khoản" },
          "403": { description: "Không có quyền hoặc không thể xóa tài khoản ADMIN" },
          "404": { description: "Không tìm thấy tài khoản" },
        },
      },
    },
    "/api/v1/users/{id}/reset-password": {
      post: {
        tags: ["Users"],
        summary: "Reset mật khẩu user về mặc định 123456 (chỉ ADMIN, không áp dụng cho ADMIN)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Đã đặt lại mật khẩu về mặc định 123456" },
          "403": { description: "Không có quyền hoặc thao tác lên tài khoản ADMIN" },
          "404": { description: "Không tìm thấy tài khoản" },
        },
      },
    },
    "/api/v1/audit-logs": {
      get: {
        tags: ["AuditLogs"],
        summary: "Nhật ký thao tác hệ thống",
        parameters: [
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 200, default: 50 } },
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          { name: "date", in: "query", schema: { type: "string", format: "date" } },
          { name: "from", in: "query", schema: { type: "string", format: "date" } },
          { name: "to", in: "query", schema: { type: "string", format: "date" } },
          { name: "action", in: "query", schema: { type: "string" } },
        ],
        responses: { "200": { description: "Danh sách audit logs kèm tổng số bản ghi và phân trang" } },
      },
    },
    "/api/v1/reports": {
      get: {
        tags: ["Reports"],
        summary: "Báo cáo tổng hợp toàn đơn vị & theo ngành",
        responses: { "200": { description: "Số liệu tổng hợp" } },
      },
    },
  },
} as const;
