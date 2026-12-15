
const fs = require("fs");
const path = require("path");

const imagesDir = path.join(__dirname, "images");
const outputPath = path.join(__dirname, "bulletin.json");

// 최신 주보 정보 생성
function generateBulletin() {

    const files = fs.readdirSync(imagesDir);
    const bulletins = {};

    // 주보 파일명 확인 및 날짜별 분류
    files.forEach(file => {
        const match = file.match(
            /^(\d{6}) ([12])\.(jpg|jpeg|png|webp)$/i
        );

        if (!match) return;

        const date = match[1];
        const page = match[2];

        if (!bulletins[date]) {
            bulletins[date] = {};
        }

        bulletins[date][page] = file;
    });

    // 앞면과 뒷면이 모두 있는 주보 검색
    const dates = Object.keys(bulletins)
        .filter(date =>
            bulletins[date]["1"] &&
            bulletins[date]["2"]
        )
        .sort((a, b) => b.localeCompare(a));

    // 등록된 주보 확인
    if (dates.length === 0) {
        throw new Error("등록된 주보가 없습니다.");
    }

    const latestDate = dates[0];

    // 날짜 표시 형식 변환
    const year = "20" + latestDate.slice(0, 2);
    const month = latestDate.slice(2, 4);
    const day = latestDate.slice(4, 6);

    // 최신 주보 정보 생성
    const bulletin = {
        date: `${year}.${month}.${day}.`,
        images: [
            "images/" + bulletins[latestDate]["1"],
            "images/" + bulletins[latestDate]["2"]
        ]
    };

    const content = JSON.stringify(bulletin, null, 4);

    // 변경된 경우에만 파일 갱신
    if (
        !fs.existsSync(outputPath) ||
        fs.readFileSync(outputPath, "utf8") !== content
    ) {
        fs.writeFileSync(outputPath, content, "utf8");

        console.log("최신 주보:", bulletin.date);
        console.log("주보 정보 업데이트 완료");
    }
}

// 최초 실행
generateBulletin();

// 로컬 자동 감시 모드
if (process.argv.includes("--watch")) {

    console.log("주보 자동 감시 시작");
    console.log("images 폴더의 변경 사항을 감시합니다.");

    let timer;

    fs.watch(imagesDir, () => {

        clearTimeout(timer);

        timer = setTimeout(() => {
            try {
                generateBulletin();
            } catch (error) {
                console.error(error.message);
            }
        }, 500);

    });

}
