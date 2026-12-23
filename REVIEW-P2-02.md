# Perfect Steal · Đánh giá độc lập sau P2-02

**Bản đánh giá** · 24/12/2026 · Commit `a953a51` · Category 3, Event Mini Game

**81/100 nếu qua vòng sơ loại.** Đây là điểm mô phỏng của một agent độc lập. Agent đọc thể lệ và trải nghiệm game trước khi tiếp cận các đánh giá trước đó. Mỗi tiêu chí chiếm 20 điểm theo trọng số bằng nhau trong [thể lệ](https://cloud9.devpost.com/rules). Điểm trình bày còn tạm tính vì chưa có video để chấm.

## Sơ loại và hồ sơ tại thời điểm chấm

Game phù hợp với [Category 3](https://cloud9.devpost.com/details/submission-specifics). README có hướng dẫn chạy WebStorm, GDD nêu IDE dự kiến. Chưa đủ căn cứ để xác nhận việc sử dụng JetBrains trong quá trình phát triển. Commit được chấm chưa có giấy phép mã nguồn mở cấp dự án. Các nguồn hiệu ứng đã được ghi trong `public/fx/CREDITS.md`. Agent chưa xác minh repo công khai, website, YouTube và Devpost ngoài máy thử.

## Phiếu điểm

| Tiêu chí | Điểm | Quan sát |
| --- | ---: | --- |
| Implementation | 18/20 | BO1 đi trọn vòng từ nhập tên, bấm A/L đến đổi đối thủ. 37/37 test đạt. Có kiểm tra hòa, giáp, né, replay, thứ tự đòn ở nhiều tốc độ render và cửa sổ kết liễu qua 2.000 đợt tấn công. Chênh lệch chỉ hiện khi đòn của người thua có cơ hội kết liễu hợp lệ. |
| Design | 17/20 | Nimbus dễ nhận diện. Hai màu, phím và vùng kết liễu nhất quán. Tutorial giúp người mới thắng ngay nhưng boss đứng chờ ở 800 HP, nên người chơi chưa luyện dự đoán trước 400 ms. Khi thi đấu phải quan sát thanh máu, đường đạn và hồi chiêu ở các vị trí khác nhau. |
| Potential impact | 17/20 | Winner stays, demo, bảng điểm, Solo và thẻ thành tích phù hợp sự kiện. BO1 ước tính 16–19 giây chơi chủ động, chưa tính nhập tên, replay và đổi khách. Bảng trống chiếm gần một phần tư màn demo khi chưa có bản ghi. Chưa có số liệu khách thực. |
| Originality | 16/20 | Last hit quen thuộc. Điểm khác biệt nằm ở đối kháng một phím, đạn môi trường, Cloud Shield và khả năng phân xử hai cú bấm sát nhau. Một người chỉ chờ tới ngưỡng vẫn có thể thắng, khiến chiều sâu dự đoán khó thấy trong ván đầu. |
| Presentation | 13/20 | Có thể mở video bằng replay cận cảnh. README có lộ trình cho giám khảo. Chưa đánh giá video, câu chuyện phát triển và dẫn chứng JetBrains. |

## Trận quan sát

Agent dùng Vite, Playwright và Chrome headless 1280×720 với SwiftShader. Hai người chơi do script điều khiển bằng phím thật của trình duyệt. Không sửa đồng hồ hay logic game.

1. Tutorial dùng A → bom tự động đưa boss về 800 HP → A → Steal secured.
2. Xem demo. Ở phiên mới, A/L mở King of the Hill. Linh và Minh chọn Express BO1.
3. Blue thắng với chênh lệch **117 ms** giữa hai người chơi. **413 ms** là thời gian từ lúc mở vùng kết liễu đến lúc đòn thắng trúng đích. Hai giá trị trả lời hai câu hỏi khác nhau.
4. Space mở kết quả 1–0. Linh giữ ghế. Ô tên người thách đấu sẵn sàng cho lượt tiếp theo.

Không gặp lỗi chặn luồng. Trong lượt chấm này agent chưa kiểm tra cảm ứng, nghe âm thanh, tải thẻ, chạy dài hay đo trên GPU booth. Ảnh và log gốc nằm trong `.test-artifacts/judge-*` trên máy đánh giá, ngoài repo.

## Thứ tự ưu tiên sau đánh giá

1. Thêm giấy phép mã nguồn mở, bằng chứng JetBrains thực tế và kiểm tra liên kết bằng cửa sổ chưa đăng nhập.
2. Mở video bằng một pha tranh chấp sát nút, giải thích hai số đo và quay đổi người. Dùng Results khi nút mở bảng kết quả.
3. Cân nhắc lượt luyện dự đoán tùy chọn với mốc còn 0,4 giây trước khi bom chạm mục tiêu.
4. Khi chưa có tên trên bảng điểm, dành chỗ mời người đầu tiên lập kỷ lục. Cân nhắc tên tự sinh cho BO1.
5. Đo thời gian thực từ tham gia đến nhường ghế, tỷ lệ tự chơi được và tỷ lệ quay lại trên máy booth.

## Ghi chú sau đánh giá

Bản chuẩn bị nộp bài bổ sung LICENSE, sửa nút Results, soạn hồ sơ và kịch bản demo. Điểm trên được giữ nguyên cho bản đã chấm. Các đề xuất còn lại chưa được coi là đã triển khai.
