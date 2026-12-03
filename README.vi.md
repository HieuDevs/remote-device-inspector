# Device Inspector

[English](README.md) · **Tiếng Việt**

Xem mọi request API mà app mobile gửi đi, và điều khiển điện thoại Android ngay trên trình duyệt. Tự host, không cần root, không cần cài chứng chỉ CA.

## Lợi ích

- **Debug API mà không phải đoán.** Thấy mọi request app gửi đi, cả HTTPS.
- **Hỗ trợ người dùng từ xa.** Xem và điều khiển điện thoại Android của họ ngay trên trình duyệt, họ ở đâu cũng được.
- **Không cần hạ tầng.** Điện thoại và trình duyệt đều tự kết nối ra relay. Không cần IP công khai, VPN hay root.

## Soi API

![Soi API](docs/media/api-demo.gif)

- Đủ headers và body, không bao giờ bị cắt. JSON, SSE, NDJSON, ảnh, PDF, media và frame WebSocket đều có trình xem phù hợp.
- Lọc (`status:5xx`, `ms:>500`, `host:api`), tìm trong body, gửi lại hoặc sửa rồi gửi, copy dạng cURL, xuất HAR.
- Thêm một interceptor vào app (Flutter, Android, iOS, React Native), hoặc không sửa code nếu dùng HTTP proxy.

## Điều khiển từ xa

![Điều khiển Android](docs/media/device-demo.gif)

- **Màn hình trực tiếp** trên trình duyệt (H.264 phần cứng): chạm, vuốt, cuộn, gõ phím, và các nút Back / Home / Recents / Lock.
- **Traffic mạng của điện thoại** hiện ngay cạnh màn hình.
- **Files**: duyệt, xem trước, tải về, upload, đổi tên và xoá file trong bộ nhớ máy.
- **Ở đâu cũng được**: người dùng cài Remote Agent, bấm **Start sharing** và đọc cho bạn mã 9 số. Qua internet thì chạy `make tunnel` và gửi domain cho người dùng.
- **Người dùng luôn nắm quyền**: dừng chia sẻ bất cứ lúc nào từ thanh thông báo. Không cấp quyền Accessibility thì phiên chỉ xem được.

| Trên điện thoại | Trên trình duyệt |
| :---: | :---: |
| <img src="docs/media/phone-agent.png" alt="App Remote Agent" width="240"> | <img src="docs/media/device-files.png" alt="Màn hình điện thoại và file trên dashboard" width="600"> |

## Bắt đầu nhanh

Với coding agent (Claude Code, Codex, Cursor…), mở agent trong thư mục repo và gửi:

```
Đọc SETUP.md và setup dự án này giúp tôi.
```

Hoặc tự làm. Cần [Bun](https://bun.com) ≥ 1.4 và Node ≥ 20.19.

```bash
make server        # → http://localhost:8080
```

| Muốn | Làm |
| :--- | :--- |
| Soi API của app | Mở **API** và làm theo hướng dẫn có sẵn (copy interceptor, bấm **Send test**). |
| Điều khiển điện thoại Android | `make run` (cắm USB) hoặc cài bản build từ `make apk`. Trên điện thoại: bật **Remote control**, bấm **Start sharing**, rồi nhập mã ở mục **Device**. Cần JDK 17 và Android SDK. |
| Truy cập từ bên ngoài | `make tunnel`, rồi dùng domain HTTPS được in ra. |

## Tài liệu

- [docs/reference.vi.md](docs/reference.vi.md): ingest API, mẹo dùng dashboard, giao thức relay và thiết bị, giới hạn, xử lý sự cố.
- [SETUP.md](SETUP.md): hướng dẫn setup từng bước.

> **Bảo mật:** đây là công cụ dev, không có đăng nhập. Ai truy cập được relay đều đọc được traffic đã bắt. Chỉ chạy trong mạng tin cậy.
