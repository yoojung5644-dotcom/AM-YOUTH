const fs = require("fs");
const path = require("path");
const net = require("net");
const crypto = require("crypto");
const { execFileSync } = require("child_process");

const rootDir = __dirname;
const imagesDir = path.join(rootDir, "images");
const eventsDir = path.join(imagesDir, "events");

const outputPath = path.join(rootDir, "bulletin.json");
const eventsOutputPath = path.join(rootDir, "events.json");

const birthdaysExcelPath = path.join(rootDir, "birthdays.xlsx");

// 실행 모드 설정
const watchMode = process.argv.includes("--watch");
const testMode = process.argv.includes("--test");

// 테스트용 생일 정보와 실제 배포용 생일 정보 분리
const birthdaysOutputPath = path.join(
    rootDir,
    testMode ? "birthdays.test.json" : "birthdays.json"
);


// 자동 배포 대상 파일 설정
const deployFiles = [
    "index.html",
    "newcomer.html",
    "pastor.html",
    "leaders.html",
    "mokjang.html",
    "team.html",
    "style.css",
    "script.js",
    "generate-bulletin.js",
    "images",
    "birthdays.json"
];


let timer;
let isDeploying = false;
let deploymentStopped = false;
let isProcessing = false;
let pendingChange = false;


// 중복 실행 방지 설정
let lockServer = null;

const projectId = crypto
    .createHash("sha256")
    .update(
        process.platform === "win32"
            ? fs.realpathSync(rootDir).toLowerCase()
            : fs.realpathSync(rootDir)
    )
    .digest("hex")
    .slice(0, 24);

const lockAddress =
    process.platform === "win32"
        ? `\\\\.\\pipe\\AM-YOUTH-${projectId}`
        : path.join(
            require("os").tmpdir(),
            `AM-YOUTH-${projectId}.sock`
        );


// 중복 실행 방지
function acquireExecutionLock() {

    return new Promise((resolve, reject) => {

        lockServer = net.createServer(socket => {

            socket.end();

        });

        lockServer.once("error", error => {

            if (error.code === "EADDRINUSE") {

                console.log("");
                console.log("자동 감시 또는 테스트 프로그램이 이미 실행 중입니다.");
                console.log("중복 실행을 방지하기 위해 프로그램을 종료합니다.");
                console.log("");

                resolve(false);

            } else {

                reject(error);

            }

        });

        lockServer.listen(lockAddress, () => {

            console.log("중복 실행 방지 활성화");

            resolve(true);

        });

    });

}


// 실행 잠금 해제
function releaseExecutionLock() {

    if (lockServer && lockServer.listening) {

        lockServer.close();

    }

}


// 프로그램 종료 처리
function shutdown() {

    clearTimeout(timer);

    releaseExecutionLock();

    console.log("");
    console.log("자동 감시 프로그램 종료");
    console.log("중복 실행 방지 해제");

    process.exit(0);

}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);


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

    return bulletin;

}


// 행사 정보 생성 (시간 지정, 날짜만 지정, 기간형 행사 지원)
function generateEvents() {

    // 행사 폴더가 없으면 자동 생성
    if (!fs.existsSync(eventsDir)) {
        fs.mkdirSync(eventsDir, { recursive: true });
    }

    const files = fs.readdirSync(eventsDir);
    const eventGroups = {};

    const weekdays = [
        "주일", "월", "화", "수", "목", "금", "토"
    ];

    // 행사 날짜 확인 및 변환
    function parseEventDate(date) {

        const year = 2000 + Number(date.slice(0, 2));
        const month = Number(date.slice(2, 4));
        const day = Number(date.slice(4, 6));

        const eventDate = new Date(
            Date.UTC(year, month - 1, day)
        );

        // 잘못된 날짜 제외
        if (
            eventDate.getUTCFullYear() !== year ||
            eventDate.getUTCMonth() !== month - 1 ||
            eventDate.getUTCDate() !== day
        ) {
            return null;
        }

        const weekday = weekdays[eventDate.getUTCDay()];

        return {
            date: formatDate(eventDate),
            displayDate: `${month}월 ${day}일 (${weekday})`
        };

    }

    files.forEach(file => {

        // 하루짜리 행사 파일명 (시간 입력 선택사항)
        // 예: 청년주일 270221 1430 1.png
        // 예: 청년주일 270221 1.png
        const singleMatch = file.match(
            /^(.+?) (\d{6})(?: (\d{4}))? ([12])\.(jpg|jpeg|png|webp)$/i
        );

        // 기간형 행사 파일명
        // 예: 겨울수련회 270226-270228 1.png
        const periodMatch = file.match(
            /^(.+?) (\d{6})-(\d{6}) ([12])\.(jpg|jpeg|png|webp)$/i
        );

        let name;
        let startDate;
        let endDate;
        let time = "";
        let displayDate;
        let page;

        // 하루짜리 행사
        if (singleMatch) {

            name = singleMatch[1];

            const date = parseEventDate(singleMatch[2]);

            if (!date) return;

            const rawTime = singleMatch[3];

            // 시간이 입력된 경우에만 시간 확인 및 변환
            if (rawTime) {

                const hour = Number(rawTime.slice(0, 2));
                const minute = Number(rawTime.slice(2, 4));

                // 잘못된 시간 제외
                if (hour > 23 || minute > 59) {
                    return;
                }

                time =
                    rawTime.slice(0, 2) + ":" +
                    rawTime.slice(2, 4);

            }

            startDate = date.date;
            endDate = date.date;

            // 시간 입력 여부에 따라 표시 형식 결정
            displayDate = time
                ? `${date.displayDate} ${time}`
                : date.displayDate;

            page = singleMatch[4];

        }

        // 기간형 행사
        else if (periodMatch) {

            name = periodMatch[1];

            const start = parseEventDate(periodMatch[2]);
            const end = parseEventDate(periodMatch[3]);

            // 잘못된 날짜 제외
            if (!start || !end) return;

            // 종료일이 시작일보다 빠르면 제외
            if (end.date < start.date) return;

            startDate = start.date;
            endDate = end.date;

            displayDate =
                `${start.displayDate} ~ ${end.displayDate}`;

            page = periodMatch[4];

        }

        // 파일명 규칙에 맞지 않는 이미지 제외
        else {

            return;

        }

        // 동일한 행사 이미지 그룹화
        const key = JSON.stringify([
            name,
            startDate,
            endDate,
            time
        ]);

        if (!eventGroups[key]) {

            eventGroups[key] = {

                name: name,

                date: startDate,

                endDate: endDate,

                time: time,

                displayDate: displayDate,

                pages: {}

            };

        }

        eventGroups[key].pages[page] =
            "images/events/" + file;

    });

    // 행사별 이미지 정리 및 시작 날짜순 정렬
    const events = Object.values(eventGroups)
        .map(event => ({

            name: event.name,

            date: event.date,

            endDate: event.endDate,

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


// 날짜 형식 변환
function formatDate(date) {

    const year = date.getUTCFullYear();

    const month = String(
        date.getUTCMonth() + 1
    ).padStart(2, "0");

    const day = String(
        date.getUTCDate()
    ).padStart(2, "0");

    return `${year}-${month}-${day}`;

}


// 생일 정보 생성
async function generateBirthdays(bulletin) {

    // 로컬 자동 감시 또는 테스트 모드에서만 엑셀 읽기
    if (!watchMode && !testMode) return;

    // 주보 날짜 확인
    const [year, month, day] = bulletin.date
        .split(".")
        .filter(Boolean)
        .map(Number);

    const bulletinDate = new Date(
        Date.UTC(year, month - 1, day)
    );

    // 생일 안내 시작 날짜
    const startServiceDate = new Date(
        Date.UTC(2027, 0, 2)
    );

    const birthdays = [];

    let startDate = new Date(bulletinDate);
    let endDate = new Date(bulletinDate);

    endDate.setUTCDate(
        endDate.getUTCDate() + 6
    );

    // 2027년 1월 2일 주보부터 생일 안내 시작
    if (bulletinDate >= startServiceDate) {

        // 첫 주에는 1월 1일 생일자도 포함
        if (
            formatDate(bulletinDate) === "2027-01-02"
        ) {

            startDate = new Date(
                Date.UTC(2027, 0, 1)
            );

        }

        // 엑셀 원본 확인
        if (!fs.existsSync(birthdaysExcelPath)) {

            throw new Error(
                "birthdays.xlsx 파일이 없습니다."
            );

        }

        // 로컬에서만 엑셀 라이브러리 사용
        const ExcelJS = require("exceljs");

        const workbook = new ExcelJS.Workbook();

        await workbook.xlsx.readFile(
            birthdaysExcelPath
        );

        // 생일 시트만 읽기
        const sheet = workbook.getWorksheet("생일");

        if (!sheet) {

            throw new Error(
                "엑셀에서 생일 시트를 찾을 수 없습니다."
            );

        }

        // 기존 엑셀 양식 확인
        for (let m = 1; m <= 12; m++) {

            if (
                sheet.getCell(5, m + 2).text.trim()
                !== `${m}월`
            ) {

                throw new Error(
                    "생일 엑셀의 월별 양식이 변경되었습니다."
                );

            }

        }

        for (let d = 1; d <= 31; d++) {

            if (
                sheet.getCell(d + 5, 2).text.trim()
                !== `${d}일`
            ) {

                throw new Error(
                    "생일 엑셀의 날짜 양식이 변경되었습니다."
                );

            }

        }

        // 해당 주간의 생일자만 추출
        for (
            let date = new Date(startDate);
            date <= endDate;
            date.setUTCDate(date.getUTCDate() + 1)
        ) {

            const birthdayMonth =
                date.getUTCMonth() + 1;

            const birthdayDay =
                date.getUTCDate();

            // 엑셀의 월별 열 및 날짜별 행
            const row = birthdayDay + 5;
            const column = birthdayMonth + 2;

            const cell = sheet.getCell(row, column);

            const value = cell.text.trim();

            if (!value) continue;

            // 쉼표 및 줄 바꿈으로 여러 생일자 구분
            const names = value
                .split(/[,，\r\n]+/)
                .map(name => name.trim())
                .filter(Boolean);

            // 같은 날짜의 중복 이름 제거
            const uniqueNames = [...new Set(names)];

            uniqueNames.forEach(name => {

                birthdays.push({

                    name: name,

                    date: formatDate(date),

                    displayDate:
                        `${birthdayMonth}월 ${birthdayDay}일`

                });

            });

        }

    }

    // 이번 주 생일 정보만 저장
    const birthdayData = {

        bulletinDate: bulletin.date,

        startDate: formatDate(startDate),

        endDate: formatDate(endDate),

        birthdays: birthdays

    };

    const content = JSON.stringify(
        birthdayData,
        null,
        4
    );

    // 생일 정보가 변경된 경우에만 갱신
    if (
        !fs.existsSync(birthdaysOutputPath) ||
        fs.readFileSync(
            birthdaysOutputPath,
            "utf8"
        ) !== content
    ) {

        fs.writeFileSync(
            birthdaysOutputPath,
            content,
            "utf8"
        );

        console.log("생일 정보 업데이트 완료");

        console.log(
            "이번 주 생일자:",
            birthdays.length + "명"
        );

    }

    // 테스트 모드에서 추출 결과 확인
    if (testMode) {

        console.log("");
        console.log("========== 생일 테스트 결과 ==========");
        console.log("기준 주보 날짜:", bulletin.date);
        console.log("조회 시작 날짜:", formatDate(startDate));
        console.log("조회 종료 날짜:", formatDate(endDate));
        console.log("생일자 수:", birthdays.length + "명");

        console.log("");

        if (birthdays.length === 0) {

            console.log("해당 기간에 생일자가 없습니다.");

        } else {

            birthdays.forEach(birthday => {

                console.log(
                    `${birthday.displayDate} - ${birthday.name}`
                );

            });

        }

        console.log("");
        console.log("======================================");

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


// 개인정보 파일 업로드 방지 확인
function checkPrivateFiles() {

    const privateFiles = [
        "birthdays.xlsx",
        "birthdays.test.json"
    ];

    privateFiles.forEach(file => {

        // Git 추적 대상인지 확인
        if (git(["ls-files", "--", file])) {

            throw new Error(
                `${file} 파일이 Git 추적 대상입니다.`
            );

        }

        // 업로드 제외 설정 확인
        try {

            git(["check-ignore", "--", file]);

        } catch {

            throw new Error(
                `${file} 파일의 .gitignore 설정을 확인하세요.`
            );

        }

    });

}


// GitHub 자동 업로드
function deployWebsite() {

    // 테스트 모드에서는 자동 배포 금지
    if (testMode) return;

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

        // 개인정보 파일 업로드 방지 확인
        checkPrivateFiles();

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


// 주보, 행사 및 생일 정보 갱신
async function updateWebsite() {

    if (isProcessing) {

        pendingChange = true;
        return;

    }

    isProcessing = true;

    try {

        const bulletin = generateBulletin();

        generateEvents();

        await generateBirthdays(bulletin);

        if (watchMode) {
            deployWebsite();
        }

    } catch (error) {

        console.error(
            "정보 업데이트 실패:",
            error.message
        );

    } finally {

        isProcessing = false;

        if (pendingChange) {

            pendingChange = false;

            handleChange();

        }

    }

}


// 파일 변경 처리
function handleChange() {

    clearTimeout(timer);

    // 마지막 파일 변경 후 5초 대기
    timer = setTimeout(() => {

        updateWebsite();

    }, 5000);

}


// 최초 실행 및 자동 감시
async function start() {

    // 로컬 자동 감시 및 테스트 중복 실행 방지
    if (watchMode || testMode) {

        const lockAcquired = await acquireExecutionLock();

        if (!lockAcquired) return;

        // 개인정보 파일 업로드 제외 설정 확인
        checkPrivateFiles();

        console.log("개인정보 파일 보호 설정 확인 완료");

    }

    // 로컬 생일 테스트 모드
    if (testMode) {

        try {

            console.log("생일 테스트 모드 실행");
            console.log("GitHub 자동 배포 비활성화");

            // 실제 주보 변경 없이 2027년 첫 주 생일 테스트
            await generateBirthdays({
                date: "2027.01.02."
            });

            console.log("생일 테스트 완료");
            console.log("테스트 결과: birthdays.test.json");
            console.log("GitHub 업로드 없이 프로그램 종료");

        } finally {

            releaseExecutionLock();

        }

        return;

    }

    // 최초 주보 및 행사 정보 생성
    const bulletin = generateBulletin();

    generateEvents();

    // Cloudflare 빌드에서는 여기까지만 실행
    if (!watchMode) return;

    // 최초 생일 정보 생성
    await generateBirthdays(bulletin);

    console.log("주보 자동 감시 시작");
    console.log("행사 자동 감시 시작");
    console.log("생일 자동 감시 시작");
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

    // HTML, CSS, JS 및 생일 엑셀 변경 감시
    fs.watch(rootDir, (eventType, filename) => {

        if (!filename) return;

        const watchedFiles = [
            "index.html",
            "newcomer.html",
            "pastor.html",
            "leaders.html",
            "mokjang.html",
            "team.html",
            "style.css",
            "script.js",
            "birthdays.xlsx"
        ];

        if (watchedFiles.includes(filename.toString())) {

            handleChange();

        }

    });

    // 감시 프로그램 시작 전 변경 사항도 반영
    handleChange();

}


start().catch(error => {

    releaseExecutionLock();

    console.error(
        "프로그램 실행 오류:",
        error.message
    );

    process.exitCode = 1;

});