
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const rootDir = __dirname;
const imagesDir = path.join(rootDir, "images");
const eventsDir = path.join(imagesDir, "events");

const outputPath = path.join(rootDir, "bulletin.json");
const eventsOutputPath = path.join(rootDir, "events.json");

const watchMode = process.argv.includes("--watch");

const deployFiles = [
    "index.html",
    "style.css",
    "script.js",
    "images"
];

let timer;
let isDeploying = false;
let deploymentStopped = false;

// 최신 주보 정보 생성
function generateBulletin() {

    const files = fs.readdirSync(imagesDir);
    const bulletins = {};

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

    // 앞면과 뒷면이 모두 등록된 주보 검색
    const dates = Object.keys(bulletins)
        .filter(date =>
            bulletins[date]["1"] &&
            bulletins[date]["2"]
        )
        .sort((a, b) => b.localeCompare(a));

    if (dates.length === 0) {
        throw new Error("등록된 주보가 없습니다.");
    }

    const latestDate = dates[0];

    const year = "20" + latestDate.slice(0, 2);
    const month = latestDate.slice(2, 4);
    const day = latestDate.slice(4, 6);

    const bulletin = {
        date: `${year}.${month}.${day}.`,
        images: [
            "images/" + bulletins[latestDate]["1"],
            "images/" + bulletins[latestDate]["2"]
        ]
    };

    const content = JSON.stringify(bulletin, null, 4);

    // 주보 정보가 변경된 경우에만 갱신
    if (
        !fs.existsSync(outputPath) ||
        fs.readFileSync(outputPath, "utf8") !== content
    ) {

        fs.writeFileSync(outputPath, content, "utf8");

        console.log("최신 주보:", bulletin.date);
        console.log("주보 정보 업데이트 완료");

    }
}

// 행사 정보 생성
function generateEvents() {

    // 행사 폴더가 없으면 자동 생성
    if (!fs.existsSync(eventsDir)) {
        fs.mkdirSync(eventsDir, { recursive: true });
    }

    const files = fs.readdirSync(eventsDir);
    const eventGroups = {};

    const weekdays = [
        "일", "월", "화", "수", "목", "금", "토"
    ];

    files.forEach(file => {

        const match = file.match(
            /^(.+?) (\d{6}) (\d{4}) ([12])\.(jpg|jpeg|png|webp)$/i
        );

        if (!match) return;

        const name = match[1];
        const date = match[2];
        const time = match[3];
        const page = match[4];

        const year = 2000 + Number(date.slice(0, 2));
        const month = Number(date.slice(2, 4));
        const day = Number(date.slice(4, 6));

        const hour = Number(time.slice(0, 2));
        const minute = Number(time.slice(2, 4));

        const eventDate = new Date(
            Date.UTC(year, month - 1, day)
        );

        // 잘못된 날짜 및 시간 제외
        if (
            eventDate.getUTCFullYear() !== year ||
            eventDate.getUTCMonth() !== month - 1 ||
            eventDate.getUTCDate() !== day ||
            hour > 23 ||
            minute > 59
        ) {
            return;
        }

        const weekday = weekdays[eventDate.getUTCDay()];

        const formattedTime =
            time.slice(0, 2) + ":" + time.slice(2, 4);

        const key = JSON.stringify([name, date, time]);

        if (!eventGroups[key]) {

            eventGroups[key] = {

                name: name,

                date: `${year}-${date.slice(2, 4)}-${date.slice(4, 6)}`,

                time: formattedTime,

                displayDate:
                    `${month}월 ${day}일 (${weekday}) ${formattedTime}`,

                pages: {}

            };

        }

        eventGroups[key].pages[page] =
            "images/events/" + file;

    });

    // 행사별 이미지 정리 및 날짜순 정렬
    const events = Object.values(eventGroups)
        .map(event => ({

            name: event.name,

            date: event.date,

            time: event.time,

            displayDate: event.displayDate,

            images: [
                event.pages["1"],
                event.pages["2"]
            ].filter(Boolean)

        }))
        .sort((a, b) => {

            const dateA = a.date + " " + a.time;
            const dateB = b.date + " " + b.time;

            return dateA.localeCompare(dateB);

        });

    const content = JSON.stringify(events, null, 4);

    // 행사 정보가 변경된 경우에만 갱신
    if (
        !fs.existsSync(eventsOutputPath) ||
        fs.readFileSync(eventsOutputPath, "utf8") !== content
    ) {

        fs.writeFileSync(
            eventsOutputPath,
            content,
            "utf8"
        );

        console.log("행사 정보 업데이트 완료");
        console.log("등록된 행사:", events.length + "개");

    }

}

// Git 명령 실행
function git(args) {

    return execFileSync("git", args, {
        cwd: rootDir,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"]
    }).trim();

}

// GitHub 자동 업로드
function deployWebsite() {

    if (isDeploying || deploymentStopped) return;

    isDeploying = true;

    try {

        // main 브랜치에서만 자동 배포
        if (git(["branch", "--show-current"]) !== "main") {
            throw new Error("현재 브랜치가 main이 아닙니다.");
        }

        // 병합 충돌 확인
        if (git(["diff", "--name-only", "--diff-filter=U"])) {
            throw new Error("Git 병합 충돌이 발생했습니다.");
        }

        // 수동 스테이징된 파일 보호
        if (git(["diff", "--cached", "--name-only"])) {
            throw new Error("수동 스테이징된 파일이 있습니다.");
        }

        // 원격 저장소 상태 확인
        git(["fetch", "origin"]);

        const behind = Number(
            git(["rev-list", "--count", "HEAD..origin/main"])
        );

        if (behind > 0) {
            throw new Error("Git Pull이 필요합니다.");
        }

        // 지정된 웹사이트 파일만 스테이징
        git(["add", "-A", "--", ...deployFiles]);

        const changes = git([
            "diff", "--cached", "--name-only"
        ]);

        if (changes) {

            console.log("웹사이트 변경 사항 감지");

            git([
                "commit",
                "-m",
                "Update website"
            ]);

            console.log("자동 Commit 완료");

        }

        const ahead = Number(
            git(["rev-list", "--count", "origin/main..HEAD"])
        );

        if (ahead > 0) {

            git(["push", "origin", "main"]);

            console.log("GitHub 자동 Push 완료");
            console.log("Cloudflare 자동 배포 시작");

        }

    } catch (error) {

        deploymentStopped = true;

        console.error(
            "자동 배포 중단:",
            error.stderr?.toString().trim() || error.message
        );

        console.log(
            "문제를 해결한 후 감시 프로그램을 다시 실행하세요."
        );

    } finally {

        isDeploying = false;

    }

}

// 파일 변경 처리
function handleChange() {

    clearTimeout(timer);

    // 마지막 파일 변경 후 5초 대기
    timer = setTimeout(() => {

        try {

            generateBulletin();
            generateEvents();
            deployWebsite();

        } catch (error) {

            console.error(error.message);

        }

    }, 5000);

}

// 최초 주보 및 행사 정보 생성
generateBulletin();
generateEvents();

// 로컬 자동 감시 모드
if (watchMode) {

    console.log("주보 자동 감시 시작");
    console.log("행사 자동 감시 시작");
    console.log("웹사이트 자동 배포 활성화");
    console.log("파일 변경 사항을 감시합니다.");

    // 주보 이미지 추가, 수정 및 삭제 감시
    fs.watch(imagesDir, () => {
        handleChange();
    });

    // 행사 이미지 추가, 수정 및 삭제 감시
    fs.watch(eventsDir, () => {
        handleChange();
    });

    // HTML, CSS, JS 변경 감시
    fs.watch(rootDir, (eventType, filename) => {

        if (!filename) return;

        const watchedFiles = [
            "index.html",
            "style.css",
            "script.js"
        ];

        if (watchedFiles.includes(filename.toString())) {
            handleChange();
        }

    });

}
