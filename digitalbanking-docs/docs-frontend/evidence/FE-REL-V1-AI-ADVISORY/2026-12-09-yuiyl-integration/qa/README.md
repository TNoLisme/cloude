# Scripts thực thi của phiên QA

Đây là bản lưu nguyên lệnh/script đã thực hiện trong phiên09/12/2026, dùng đường dẫn worktree/toolchain của máy kiểm. Runtime là project riêng cloude-ai-v4-20261209; secret sinh ngẫu nhiên nằm ngoài repo trong thư mục Temp, không có trong artifact. Browser yêu cầu Playwright1.62.1 và Chrome; MSW tắt. Provider là HTTP double, không SystemOne hosted.

Không chạy setup lặp vào project/DB đang dùng: phiên này chỉ sửa YAML trước khi stack được tạo thành công, seed không đổi password đã lưu. Khi tái lập, dùng project/DB/private-directory mới và kiểm cổng/fixture deadline; không sửa timestamp hoặc chạy nhầm QA chung. Sau khi đổi đường dẫn cho máy kiểm mới, chạy Gradle/FE gates, setup, API, browser, native-money, trace, edge theo thứ tự trong report. Các script browser/API dùng login/OTP chính thức; không sao chép cookie hoặc đọc secret container.
