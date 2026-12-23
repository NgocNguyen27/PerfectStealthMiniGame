# Perfect Steal — đánh giá trước P0

Cloud9 × JetBrains Sky’s The Limit 2026 · Category 3 · Event Mini Game

Đây là đánh giá mô phỏng từ góc nhìn giám khảo. [Roadmap triển khai](ROADMAP.md) theo dõi riêng trạng thái sau review. Điểm số dưới đây giữ nguyên mốc ban đầu.

## Kết quả

| Tiêu chí | /10 | Nhận xét |
|---|---:|---|
| Implementation | 8.7 | Combat, replay, lưu điểm và luân chuyển người chơi khá hoàn chỉnh. |
| Design | 8.2 | Hình ảnh nhất quán, cần ưu tiên thông tin quyết định cú đánh. |
| Potential Impact | 8.8 | Đấu trực tiếp, giữ ghế và màn hình phụ phù hợp sự kiện. |
| Originality | 7.5 | Cơ chế tranh last hit tốt, cần dấu ấn riêng. |
| Presentation | 7.6 | Chưa truyền đạt đủ nhanh luật chơi và liên hệ với Cloud9. |

**81,6/100** với năm tiêu chí ngang nhau. Mục tiêu tham khảo sau hoàn thiện là 92,4/100 (9.4, 9.3, 9.5, 8.7, 9.3). Chưa xem video dự thi, bằng chứng JetBrains hoặc bài của đối thủ.

## Trải nghiệm từ khi đến booth đến lúc chơi lại

### 1. Menu 8.2 · thiết lập 7.5 · mobile 7.0

Boss lớn, logo dễ nhớ, nền rừng có chiều sâu và bảng màu xanh vàng hợp nhau. Ba nút ngang hàng lại khiến Solo nổi nhất tại quầy. Đặt King of the Hill trước trong booth, nhấn A/L để vào nhanh. Dùng chữ thể thao cho hành động, serif cho boss, giảm chữ hoa ở mô tả dài. Ghi rõ carousel chỉ xem trước vì PvP mở màn với Titan và Solo chọn ngẫu nhiên. Thêm kỹ năng đặc trưng, độ khó và ánh sáng theo boss.

Popup BO3/BO5 sạch nhưng thiếu thông tin. Thêm chân dung theo thứ tự, số ván cần thắng và thời lượng đo được. Tích hợp màn đối đầu vào countdown sẵn có. Ở 390 × 844 còn khoảng trống giữa boss và logo, chữ và nút phụ nhỏ. Ưu tiên PC, sau đó tối ưu Solo dọc và PvP ngang, thử chạm đồng thời.

### 2. Ý tưởng 8.8 · gameplay 8.5 · chiều sâu 7.3 · hướng dẫn 6.5

Mỗi người một phím, 900 sát thương sau 400 ms, hồi ba giây sau va chạm. Độ trễ tạo cơ hội dự đoán đạn môi trường, tranh kết liễu và chủ động đổi nhịp bằng đòn sớm. Người mới có thể chỉ đứng đợi HP xuống 900. Giải thích đòn sớm và hồi chiêu, tránh coi mọi lần đánh sớm là sai.

Mục tiêu là hiểu luật trong 10 giây dù chưa chơi MOBA. Cho tập A/L hoặc chạm, nhìn vòng niệm 400 ms, dự đoán một đòn làm HP tụt xuống dưới 900 rồi xem kết quả. Cho bỏ qua, chơi lại và vào trận ngay. Dạy giáp, hồi máu, miễn nhiễm và sudden death theo ngữ cảnh.

### 3. HUD 7.8 · đồ họa môi trường 8.8 · boss 8.2 · animation và VFX 7.7

Hai ghế đối xứng, màu và cooldown rõ. Ở 1366 × 768 thanh máu khoảng 510 × 26 px còn nhỏ so với tên boss. Thử rộng hơn 20–30%, cao 36–42 px, tăng chữ số và mốc 900. Tín hiệu nguy hiểm phải tính cả giáp và trạng thái miễn nhiễm. Đưa cảnh báo đòn sắp tới gần HP để giảm đảo mắt. Đổi dòng nhắc kỹ năng lặp lại thành thông tin theo tình huống.

Nền chi tiết cạnh tranh với boss. Thử giảm bão hòa 10–15%, tăng bóng tiếp xúc và viền sáng. Thêm nhịp thở, chuyển trọng tâm, phản ứng đúng hướng và động tác kết liễu riêng. Giữ một arena, đổi màu và hạt theo Titan (điện), Golem (tàn lửa), Guardian (tuyết), Serpent (hư không), Dragon (bụi sao).

Phím cần phản hồi ngay, tích điện rõ trong 400 ms rồi mới va chạm. Tách đánh thường, steal, perfect, shutdown và sudden death. Thử hiệu ứng ngắn sau khi đã chốt kết quả, tôn trọng reduced motion. Chưa nghe trọn phần phối âm. Ưu tiên âm bắt đầu cast, vào ngưỡng, va chạm, perfect và shutdown. Mọi cue quan trọng cần tín hiệu hình ảnh trong booth ồn.

### 4. Replay 8.3 · chơi lại 8.0 · khán giả 8.4

Replay là lợi thế. Hiển thị mốc vào ngưỡng, lúc hai bên bấm và lúc sét chạm. Chỉ hiện chênh lệch khi có thể so sánh hợp lệ. Ví dụ bấm lúc 9.600 ms, boss vào ngưỡng và sét chạm cùng lúc 10.000 ms cho kết quả 0 ms. Đây là độ lệch thời điểm kết liễu. Đổi Reaction Time thành Steal Timing. Thử các mốc 0–25 Perfect Steal, 26–75 Incredible, 76–150 Excellent, 151–300 Great, trên 300 Secured, sau đó cân bằng bằng playtest.

Solo có 10 cấp. Có thể tạo đối thủ thích đánh sớm, chờ chắc hoặc dự đoán đạn. King of the Hill là điểm bán chính. Phóng lớn tên champion, streak và thời điểm tốt nhất, giới thiệu challenger và ăn mừng Shutdown khi hạ nhà vô địch.

### 5. Vận hành 9.0 · nhận diện Cloud9 5.5

Attract mode, màn hình phụ, IndexedDB, lưu thẻ, export, giải phóng ghế và chạy local là lợi thế. Ẩn quản trị ở booth và bảo vệ reset. Cân nhắc Express BO1 khi đông. Đo thời lượng, lượt chơi mỗi giờ, số shutdown và chuỗi cao nhất tại máy.

Thử màu trời, trắng, banner và thẻ sự kiện với tài sản được phép. Cloud 9 Challenge có thể thưởng danh hiệu khi thắng chín trận liên tiếp. Thông điệp gợi ý “You’ve watched the pros steal objectives. Now it’s your turn.”

### 6. Hiệu năng sơ bộ 8.5

Chrome headless, bản dev 1366 × 768, 1.740 khoảng requestAnimationFrame, trung vị 6,1 ms, P95 6,2 ms, một khoảng trên 50 ms. Mẫu ngắn, chưa đại diện GPU booth. 24/24 unit test đạt. Lần đầu test booth lỗi window.round ở dòng 193, chạy lại đạt 100 BO5. Đổi tên helper trong lần thử riêng cũng đạt, chưa xác định nguyên nhân. Test tăng tốc bỏ qua phần lớn render.

Đo cold start, shader đầu tiên, boss mới, meteor, cast, vỡ boss, replay và chuyển ván. Mục tiêu thử trên laptop GPU tích hợp là 60 FPS, P95 gần 16,7 ms, phản hồi ban đầu dưới 50 ms, bộ nhớ ổn định 30–60 phút. Nếu cần, giảm render scale 3D và particle, giữ UI sắc nét.

## Demo và hồ sơ

| Thời gian | Cảnh quay |
|---|---|
| 0–10 s | Mở bằng pha sát nút, chênh lệch ms và replay |
| 10–25 s | Mục đích tại booth |
| 25–45 s | A/L, 900 damage, 400 ms |
| 45–70 s | Hai người thật chơi và phản ứng |
| 70–90 s | Năm boss |
| 90–115 s | Giữ ghế và Shutdown |
| 115–135 s | Bảng điểm, màn hình phụ và thẻ |
| 135–155 s | Offline, kiểm thử và ví dụ sử dụng JetBrains thật |
| 155–170 s | Perfect Steal và lời mời thách đấu |

Chuẩn bị trả lời về người chưa chơi MOBA, công bằng input, chiều sâu dự đoán, mất mạng, sức chứa mỗi giờ, khán giả, Cloud9 và JetBrains. Rà lại LICENSE, quyền tài sản và tài liệu Category 2 trong HACKATHON.md trước khi nộp. Tránh mở rộng sang multiplayer online, tài khoản, shop, backend, chatbot hoặc thêm nhiều phím trong giai đoạn này.
