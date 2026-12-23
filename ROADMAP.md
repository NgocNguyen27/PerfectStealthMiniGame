# Perfect Steal — roadmap sau [đánh giá hackathon](REVIEW.md)

Mốc đầu 81,6/100. Ưu tiên khách tại booth, giữ mỗi người một phím. Ước lượng ban đầu cho P0 là 31–56 giờ, chưa tính thời gian chờ phần cứng và playtest.

## P0 · Trước khi nộp

| ID | Hạng mục | Giờ | Tiêu chí kiểm tra |
|---|---|---:|---|
| 01 | HUD | 3–5 | HP và vạch 1.000 dễ đọc, tính giáp, tránh báo sai lúc boss biến mất hoặc miễn nhiễm |
| 02 | Tập chơi | 6–10 | A/L và chạm, 400 ms, kết liễu, bỏ qua và thử lại, không ghi điểm |
| 03 | Steal Timing | 1–2 | Đổi tên chỉ số, giữ điểm cũ, giải thích 0 ms |
| 04 | Perfect Steal | 3–5 | Danh hiệu theo thời gian, kiểm thử các mốc |
| 05 | Menu booth | 2–4 | King of the Hill đầu tiên, giữ đường vào nhanh |
| 06 | Kết liễu | 6–10 | Tín hiệu của bên thắng, không đổi mô phỏng, reduced motion |
| 07 | Cloud9 | 4–8 | Phân biệt chủ đề booth với giao diện thường, dùng tài sản được phép |
| 08 | Vận hành | 2–4 | Khách không truy cập reset từ menu booth, người vận hành còn đường xuất dữ liệu |
| 09 | Hiệu năng | 4–8 | Unit, BO5, đo render thật, kiểm tra laptop yếu và chạy dài |

### Trạng thái P0 sau phản hồi demo

- **01–04 đã triển khai.** HUD hiển thị mốc 1.000 tính cả giáp, Steal Timing và năm danh hiệu. Tutorial dùng boss thật 2.500 HP. Lần cast đầu còn 1.500 HP, một quả bom đưa boss xuống 800 HP rồi chờ người chơi kết liễu. Bài tập không ghi điểm. How to play mở hướng dẫn chữ.
- **05–08 đã triển khai.** Lần mở đầu mặc định Booth mode ON. Công tắc ở Settings lưu lựa chọn. Nimbus Sovereign có đấu trường mây, giáp và cánh chuyển động, mở màn PvP ở booth. Có hiệu ứng và âm thanh kết liễu, hỗ trợ giảm chuyển động, thẻ thành tích và màn hình phụ theo chủ đề. Moderator có cổng PIN, xuất dữ liệu, xác nhận xóa và khóa khi đóng. PIN trong ứng dụng client chỉ tránh thao tác nhầm.
- **09 đã xử lý cú giật đầu countdown trong các lần đo.** Dựng trước HUD, thanh sát thương, hiệu ứng niệm và countdown cùng lúc khởi động Babylon.js. Giảm cập nhật DOM lặp và bỏ bộ lọc độ sáng khi cast. Giữ nguyên thời gian tính đòn. Đổi lại, một phần chi phí hiển thị chuyển sang màn tải.
- **Kiểm thử.** 30 unit test đạt. 100 trận BO5 tăng tốc, thử riêng Nimbus, kiểm thử Chrome production với cảm ứng, PIN, fullscreen, lưu thiết lập, pause/resume và kích thước hộp thoại đạt. Vite vẫn cảnh báo gói JavaScript chính lớn. Cần thử trên máy booth thật và với người chơi mới.

### Nhật ký đo

Bản trước P0-09 ghi khoảng frame dài nhất 630,5 ms và 618,2 ms ngay đầu countdown ở CPU thường và giới hạn 4×. Thử tắt âm thanh vẫn có khoảng 624,4 ms. Sau khi dựng trước HUD, hai mẫu của Storm Titan và Nimbus ở CPU thường có khoảng dài nhất sau GO lần lượt 18,1 và 12,2 ms. Countdown lần lượt tối đa 24,1 và 115,3 ms. Đây là mẫu ngắn trước đợt chỉnh menu cuối, có phiên kiểm thử dài chạy đồng thời. Không suy ra FPS trên phần cứng khác. Xem README để đo lại và lưu log từng frame.

### Đo lại sau khi chỉnh menu

Đã chạy demo 30 phút trên bản tích hợp Nimbus trước khi chỉnh menu lần cuối. Log `.test-artifacts/soak-1797998026271.jsonl` ghi đủ sáu boss và nhận phím A để tham gia sau 1.800.149 ms. Nhịp khung hình giảm mạnh ở cuối lượt chạy. Cần kiểm tra nguyên nhân trên máy đích.

Sau khi đóng phiên chạy dài, đo lại bản build cuối bằng Chrome headless 1366 × 768. Số liệu dưới đây tính bằng ms. Mỗi cấu hình chạy một lần. Log gốc lưu trong `.test-artifacts/frames-*.json`, đường dẫn từng lần ghi trong `isolated-0.log` đến `isolated-3.log`.

| Boss | CPU | Countdown dài nhất giữa hai frame | P95 sau GO | Dài nhất sau GO |
|---|---|---:|---:|---:|
| Storm Titan | Thường | 41,4 | 73,3 | 101,7 |
| Nimbus | Thường | 125,3 | 70,3 | 104,7 |
| Storm Titan | Giới hạn 4× | 90,8 | 70,3 | 146,1 |
| Nimbus | Giới hạn 4× | 101,5 | 68,8 | 109,5 |

Không tái hiện khoảng dừng 600 ms khi đếm ngược. **P0-09 còn mở** vì P95 sau GO chưa đạt mục tiêu dưới 20 ms. Chưa xác định nguồn biến động. So sánh cùng bản build khi máy rảnh và sau 30 phút, kèm tải CPU/GPU và Chrome Performance trace trước khi thay đổi chất lượng đồ họa.

## P1 · Tăng sức hút tại sự kiện

- [x] Timeline replay cho lúc bấm, mốc 1.000, va chạm và chênh lệch hợp lệ.
- [x] Màu và hạt riêng từng arena, animation đặc trưng từng boss.
- [x] King of the Hill giới thiệu người giữ ghế và chuỗi thắng trước trận. Booth Mode có nhãn SPECIAL EVENT BOSS cho Nimbus và tự chạy demo sau 20 giây.
- [x] Preview boss, BO3/BO5 có đội hình, thời lượng đo được và phím.
- [x] Preset đồ họa và điều chỉnh render scale nếu phép đo cho thấy cần thiết.
- [x] Express BO1, thống kê lượt chơi mỗi giờ, thời lượng, streak và shutdown.
- [x] Ryan chỉ đọc Incredible và Perfect Steal một lần khi hiện badge. Đã bỏ nhạc thưởng riêng theo phản hồi.
- [ ] Nghe thử tại booth ồn bằng loa thực tế, kiểm tra độ rõ của hai câu đọc, tiếng đếm ngược và tiếng va chạm.

## P2 · Sau khi ổn định

- [ ] Cá tính AI, thử thách theo ngày.
- [x] P2-02 · Nâng cấp 6 đấu trường hiện có với hiệu ứng môi trường riêng, chuyển động vào trận, thay đổi theo máu boss và hiệu ứng khi bị hạ. Kiểm tra bằng `node tests/arenas.mjs`.
- [ ] Mobile dọc/ngang, chạm đồng thời và tùy chọn màu dễ phân biệt.
- [ ] Cosmetic và danh hiệu thành tích.

## Kiểm chứng trước demo

Thử với người chưa chơi MOBA, ghi thời gian hiểu luật, số lần cần giải thích và ý muốn chơi lại. Đo 30–60 phút trên máy booth, thử offline và trình chiếu màn hình phụ. Rà giấy phép, bằng chứng JetBrains và quay demo dưới ba phút theo [kịch bản](REVIEW.md#demo-và-hồ-sơ).
