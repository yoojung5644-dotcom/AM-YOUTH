// 최신 주보 날짜 및 이미지 자동 불러오기
async function loadBulletin() {

    const bulletinArea = document.querySelector(".bulletin");
    const bulletinDate = document.getElementById("bulletinDate");
    const bulletinFront = document.getElementById("bulletinFront");
    const bulletinBack = document.getElementById("bulletinBack");

    try {
        const response = await fetch("bulletin.json", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("주보 정보를 불러올 수 없습니다.");
        }

        const bulletin = await response.json();

        if (
            !bulletin.date ||
            !Array.isArray(bulletin.images) ||
            bulletin.images.length !== 2
        ) {
            throw new Error("주보 정보가 올바르지 않습니다.");
        }

        bulletinFront.src = bulletin.images[0];
        bulletinBack.src = bulletin.images[1];

        // 최신 주보 이미지 로딩 완료 대기
        await Promise.all([
            bulletinFront.decode(),
            bulletinBack.decode()
        ]);

        // 날짜와 최신 주보 이미지 동시에 표시
        bulletinDate.textContent = bulletin.date;
        bulletinArea.hidden = false;

        // 행사 및 생일 정보 확인을 위해 주보 날짜 반환
        return bulletin.date;

    } catch (error) {
        console.error("주보 자동 업데이트 실패:", error);
        bulletinDate.textContent = "불러오기 실패";
        return null;
    }
}

// 청년회 행사 자동 불러오기
async function loadEvents(bulletinDate) {

    const eventSection = document.getElementById("eventSection");
    const eventList = document.getElementById("eventList");

    eventSection.hidden = true;
    eventList.replaceChildren();

    // 주보 정보를 불러오지 못한 경우 행사 영역 숨김
    if (!bulletinDate) return;

    try {

        const response = await fetch("events.json", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("행사 정보를 불러올 수 없습니다.");
        }

        const events = await response.json();

        if (!Array.isArray(events)) {
            throw new Error("행사 정보가 올바르지 않습니다.");
        }

        // 주보 날짜 형식 확인
        if (!/^\d{4}\.\d{2}\.\d{2}\.$/.test(bulletinDate)) {
            return;
        }

        // 주보 날짜를 행사 비교용 날짜로 변환
        const referenceDate = bulletinDate
            .replace(/\.$/, "")
            .replace(/\./g, "-");

        // 행사 종료일 기준으로 지난 행사 제외
        // 하루짜리 행사와 기간형 행사 모두 지원
        const activeEvents = events
            .filter(event =>
                event &&
                typeof event.date === "string" &&
                (event.endDate || event.date) >= referenceDate &&
                Array.isArray(event.images) &&
                event.images.length > 0
            )
            .sort((a, b) =>
                (a.date + " " + (a.time || "")).localeCompare(
                    b.date + " " + (b.time || "")
                )
            );

        // 등록된 행사가 없으면 행사 영역 숨김
        if (activeEvents.length === 0) {
            return;
        }

        activeEvents.forEach(event => {

            // 개별 행사 영역 생성
            const eventItem = document.createElement("div");
            eventItem.className = "event-item";

            // 행사별 이미지 그룹 설정
            eventItem.setAttribute("data-gallery", "");

            // 포스터 영역 생성
            const eventGrid = document.createElement("div");
            eventGrid.className = "event-grid";

            // 포스터가 한 장인 경우
            if (event.images.length === 1) {
                eventGrid.classList.add("single-image");
            }

            // 행사 포스터 자동 생성
            event.images.forEach((src, index) => {

                const button = document.createElement("button");

                button.className = "image-button";
                button.type = "button";

                const image = document.createElement("img");

                image.src = src;
                image.alt =
                    `${event.name} 포스터 ${index + 1}`;

                button.appendChild(image);
                eventGrid.appendChild(button);

            });

            // 행사 이름 생성
            const eventName = document.createElement("h3");

            eventName.className = "event-name";
            eventName.textContent = event.name;

            // 행사 날짜 및 기간 생성
            const eventDate = document.createElement("p");

            eventDate.className = "event-date";
            eventDate.textContent = event.displayDate;

            // 행사 영역에 추가
            eventItem.appendChild(eventGrid);
            eventItem.appendChild(eventName);
            eventItem.appendChild(eventDate);

            eventList.appendChild(eventItem);

        });

        // 등록된 행사 표시
        eventSection.hidden = false;

    } catch (error) {

        eventSection.hidden = true;

        console.error("행사 자동 업데이트 실패:", error);

    }

}


// 이번 주 생일 자동 불러오기
async function loadBirthdays(bulletinDate) {

    const birthdaySection = document.getElementById("birthdaySection");
    const birthdayList = document.getElementById("birthdayList");

    birthdaySection.hidden = true;
    birthdayList.replaceChildren();

    // 주보 정보를 불러오지 못한 경우 생일 영역 숨김
    if (!bulletinDate) return;

    try {

        const response = await fetch("birthdays.json", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("생일 정보를 불러올 수 없습니다.");
        }

        const birthdayData = await response.json();

        if (
            !birthdayData ||
            !Array.isArray(birthdayData.birthdays)
        ) {
            throw new Error("생일 정보가 올바르지 않습니다.");
        }

        // 주보 날짜와 생일 정보의 기준 날짜가 다르면 숨김
        if (birthdayData.bulletinDate !== bulletinDate) {
            return;
        }

        // 2027년 1월 2일 주보부터 생일 안내 시작
        if (bulletinDate < "2027.01.02.") {
            return;
        }

        // 생일자 날짜순 정렬
        const birthdays = birthdayData.birthdays
            .filter(birthday =>
                birthday &&
                typeof birthday.name === "string" &&
                birthday.name.trim() &&
                typeof birthday.date === "string" &&
                typeof birthday.displayDate === "string"
            )
            .sort((a, b) =>
                a.date.localeCompare(b.date)
            );

        // 해당 주 생일자가 없으면 생일 영역 숨김
        if (birthdays.length === 0) {
            return;
        }

        birthdays.forEach(birthday => {

            // 개별 생일자 영역 생성
            const birthdayItem = document.createElement("div");
            birthdayItem.className = "birthday-item";

            // 생일자 이름 생성
            const birthdayName = document.createElement("h3");
            birthdayName.className = "birthday-name";
            birthdayName.textContent = birthday.name;

            // 생일 날짜 생성
            const birthdayDate = document.createElement("span");
            birthdayDate.className = "birthday-date";
            birthdayDate.textContent = birthday.displayDate;

            // 생일자 영역에 추가
            birthdayItem.appendChild(birthdayName);
            birthdayItem.appendChild(birthdayDate);

            birthdayList.appendChild(birthdayItem);

        });

        // 해당 주 생일자 표시
        birthdaySection.hidden = false;

    } catch (error) {

        birthdaySection.hidden = true;

        console.error("생일 자동 업데이트 실패:", error);

    }

}

// 상세 페이지 이동 전 스크롤 위치 저장
document.querySelectorAll(".about-button").forEach(button => {
    button.addEventListener("click", () => {

        sessionStorage.setItem(
            "mainScrollPosition",
            String(window.scrollY)
        );

        sessionStorage.setItem(
            "mainScrollOffset",
            String(button.getBoundingClientRect().top)
        );

        sessionStorage.setItem(
            "mainScrollTarget",
            button.getAttribute("href")
        );

    });
});


// 메인 페이지 스크롤 위치 복원
function restoreMainScroll() {

    const savedPosition =
        sessionStorage.getItem("mainScrollPosition");

    const savedOffset =
        sessionStorage.getItem("mainScrollOffset");

    const savedTarget =
        sessionStorage.getItem("mainScrollTarget");

    if (savedPosition === null) return;

    const target = Array.from(
        document.querySelectorAll(".about-button")
    ).find(button =>
        button.getAttribute("href") === savedTarget
    );

    const position = target && savedOffset !== null
        ? window.scrollY +
          target.getBoundingClientRect().top -
          Number(savedOffset)
        : Number(savedPosition);

    window.scrollTo({
        top: position,
        behavior: "instant"
    });

    sessionStorage.removeItem("mainScrollPosition");
    sessionStorage.removeItem("mainScrollOffset");
    sessionStorage.removeItem("mainScrollTarget");
}


// 홈페이지 접속 시 최신 주보, 행사 및 생일 불러오기
loadBulletin().then(async bulletinDate => {

    await Promise.all([
        loadEvents(bulletinDate),
        loadBirthdays(bulletinDate)
    ]);

    // 행사 포스터 이미지 로딩 완료 대기
    const eventImages = document.querySelectorAll(
        "#eventList img"
    );

    await Promise.allSettled(
        Array.from(eventImages, image => image.decode())
    );

    // 웹폰트 로딩 완료 대기
    if (document.fonts) {
        await document.fonts.ready;
    }

    // 화면 배치 완료 후 스크롤 위치 복원
    requestAnimationFrame(() => {
        requestAnimationFrame(restoreMainScroll);
    });

});


// 브라우저 자체 뒤로가기 대응
window.addEventListener("pageshow", event => {
    if (event.persisted) {
        requestAnimationFrame(restoreMainScroll);
    }
});


// 이미지 확대 화면 요소
const modal = document.getElementById("imageModal");
const modalImage = document.getElementById("modalImage");
const closeModal = document.getElementById("closeModal");

const prevImage = document.getElementById("prevImage");
const nextImage = document.getElementById("nextImage");
const imageCounter = document.getElementById("imageCounter");

const MIN_SCALE = 1;
const MAX_SCALE = 5;
const DOUBLE_TAP_SCALE = 2;
const SWIPE_DISTANCE = 50;

let currentImages = [];
let currentIndex = 0;

let scale = 1;
let translateX = 0;
let translateY = 0;

let startX = 0;
let startY = 0;
let initialX = 0;
let initialY = 0;

let hasMoved = false;
let wasPinching = false;
let gestureStartScale = 1;

let lastTap = 0;
let lastTapX = 0;
let lastTapY = 0;

let pinchStartDistance = 0;
let pinchStartScale = 1;
let pinchImageX = 0;
let pinchImageY = 0;

const pointers = new Map();


// 이미지 확대 및 이동 적용
function updateTransform() {
    modalImage.style.transform =
        `translate(${translateX}px, ${translateY}px) scale(${scale})`;
}


// 이미지 확대 상태 초기화
function resetZoom() {
    scale = 1;
    translateX = 0;
    translateY = 0;

    hasMoved = false;
    wasPinching = false;
    gestureStartScale = 1;

    lastTap = 0;
    lastTapX = 0;
    lastTapY = 0;

    pointers.clear();
    updateTransform();
}


// 이미지 이동 범위 제한
function limitPosition() {
    const rect = modalImage.getBoundingClientRect();
    const modalRect = modal.getBoundingClientRect();

    const centerX =
        rect.left + rect.width / 2 - translateX;

    const centerY =
        rect.top + rect.height / 2 - translateY;

    const halfWidth = rect.width / 2;
    const halfHeight = rect.height / 2;

    if (rect.width > modalRect.width) {
        const minX = modalRect.right - centerX - halfWidth;
        const maxX = modalRect.left - centerX + halfWidth;

        translateX = Math.max(
            minX,
            Math.min(maxX, translateX)
        );
    } else {
        translateX = 0;
    }

    if (rect.height > modalRect.height) {
        const minY = modalRect.bottom - centerY - halfHeight;
        const maxY = modalRect.top - centerY + halfHeight;

        translateY = Math.max(
            minY,
            Math.min(maxY, translateY)
        );
    } else {
        const minY = modalRect.top - centerY + halfHeight;
        const maxY = modalRect.bottom - centerY - halfHeight;

        translateY = Math.max(
            minY,
            Math.min(maxY, translateY)
        );
    }
}


// 이미지 위치 보정 및 적용
function applyTransform() {
    if (scale === MIN_SCALE) {
        translateX = 0;
        translateY = 0;
        updateTransform();
        return;
    }

    updateTransform();
    limitPosition();
    updateTransform();
}


// 사진 이동 버튼 및 번호 갱신
function updateNavigation() {
    const multipleImages = currentImages.length > 1;

    prevImage.hidden =
        !multipleImages || currentIndex === 0;

    nextImage.hidden =
        !multipleImages ||
        currentIndex === currentImages.length - 1;

    imageCounter.hidden = !multipleImages;

    imageCounter.textContent =
        `${currentIndex + 1} / ${currentImages.length}`;
}


// 현재 사진 표시
function showImage(index) {
    if (index < 0 || index >= currentImages.length) {
        return;
    }

    currentIndex = index;

    const image = currentImages[currentIndex];

    resetZoom();

    modalImage.src = image.currentSrc || image.src;
    modalImage.alt = image.alt;

    updateNavigation();
}


// 이전 사진으로 이동
function showPreviousImage() {
    showImage(currentIndex - 1);
}


// 다음 사진으로 이동
function showNextImage() {
    showImage(currentIndex + 1);
}


// 이미지 확대 화면 열기
// 자동 생성된 행사 포스터도 클릭 가능
document.addEventListener("click", event => {

    const button = event.target.closest(".image-button");

    if (!button) return;

    const image = button.querySelector("img");

    if (!image) return;

    // 주보 및 개별 행사별 사진 그룹 설정
    const group = button.closest(
        "[data-gallery], .bulletin, .event-item"
    );

    currentImages = group
        ? Array.from(
            group.querySelectorAll(".image-button img")
        )
        : [image];

    currentIndex = currentImages.indexOf(image);

    showImage(currentIndex);

    modal.showModal();
    document.body.classList.add("modal-open");

});


// 이전 사진 버튼
prevImage.addEventListener("click", showPreviousImage);


// 다음 사진 버튼
nextImage.addEventListener("click", showNextImage);


// 더블 탭 위치 기준 확대 및 축소
function toggleZoom(x, y) {
    if (scale === MIN_SCALE) {
        const rect = modalImage.getBoundingClientRect();

        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;

        scale = DOUBLE_TAP_SCALE;

        translateX += (centerX - x) * (scale - 1);
        translateY += (centerY - y) * (scale - 1);

        applyTransform();
    } else {
        scale = MIN_SCALE;
        translateX = 0;
        translateY = 0;

        updateTransform();
    }
}


// 두 손가락 사이 거리 계산
function getPinchDistance() {
    const [first, second] = [...pointers.values()];

    return Math.hypot(
        second.x - first.x,
        second.y - first.y
    );
}


// 두 손가락 중심 좌표 계산
function getPinchCenter() {
    const [first, second] = [...pointers.values()];

    return {
        x: (first.x + second.x) / 2,
        y: (first.y + second.y) / 2
    };
}


// 핀치 줌 시작
function startPinch() {
    const center = getPinchCenter();
    const rect = modalImage.getBoundingClientRect();

    pinchStartDistance = Math.max(1, getPinchDistance());
    pinchStartScale = scale;

    pinchImageX =
        (center.x - rect.left - rect.width / 2) / scale;

    pinchImageY =
        (center.y - rect.top - rect.height / 2) / scale;

    wasPinching = true;
    hasMoved = true;
    lastTap = 0;
}


// 이미지 터치 시작
modalImage.addEventListener("pointerdown", event => {
    if (event.pointerType === "mouse" && event.button !== 0) {
        return;
    }

    if (pointers.size >= 2) return;

    pointers.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY
    });

    modalImage.setPointerCapture(event.pointerId);

    if (pointers.size === 1) {
        startX = event.clientX;
        startY = event.clientY;

        initialX = translateX;
        initialY = translateY;

        gestureStartScale = scale;

        hasMoved = false;
        wasPinching = false;
    }

    if (pointers.size === 2) {
        startPinch();
    }
});


// 이미지 드래그 및 핀치 줌
modalImage.addEventListener("pointermove", event => {
    if (!pointers.has(event.pointerId)) return;

    pointers.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY
    });

    // 두 손가락 확대 및 축소
    if (pointers.size === 2) {
        const distance = getPinchDistance();
        const center = getPinchCenter();

        const rect = modalImage.getBoundingClientRect();

        const baseCenterX =
            rect.left + rect.width / 2 - translateX;

        const baseCenterY =
            rect.top + rect.height / 2 - translateY;

        scale = Math.max(
            MIN_SCALE,
            Math.min(
                MAX_SCALE,
                pinchStartScale * distance / pinchStartDistance
            )
        );

        translateX =
            center.x - baseCenterX - pinchImageX * scale;

        translateY =
            center.y - baseCenterY - pinchImageY * scale;

        applyTransform();
        return;
    }

    // 한 손가락 드래그 이동
    const moveX = event.clientX - startX;
    const moveY = event.clientY - startY;

    if (Math.abs(moveX) > 8 || Math.abs(moveY) > 8) {
        hasMoved = true;
    }

    if (!hasMoved) return;

    // 기본 배율에서는 사진 이동 대신 스와이프 대기
    if (scale === MIN_SCALE) return;

    translateX = initialX + moveX;
    translateY = initialY + moveY;

    applyTransform();
});


// 이미지 터치 종료
modalImage.addEventListener("pointerup", event => {
    if (!pointers.has(event.pointerId)) return;

    pointers.delete(event.pointerId);

    // 두 손가락에서 한 손가락으로 전환
    if (pointers.size === 1) {
        const remaining = [...pointers.values()][0];

        startX = remaining.x;
        startY = remaining.y;

        initialX = translateX;
        initialY = translateY;

        hasMoved = true;
        lastTap = 0;
        return;
    }

    const moveX = event.clientX - startX;
    const moveY = event.clientY - startY;

    // 모바일 좌우 스와이프 감지
    if (
        event.pointerType === "touch" &&
        !wasPinching &&
        gestureStartScale === MIN_SCALE &&
        scale === MIN_SCALE &&
        Math.abs(moveX) >= SWIPE_DISTANCE &&
        Math.abs(moveX) > Math.abs(moveY) * 1.5
    ) {
        lastTap = 0;

        if (moveX < 0) {
            showNextImage();
        } else {
            showPreviousImage();
        }

        return;
    }

    // 드래그 및 핀치 줌 종료
    if (hasMoved || wasPinching) {
        lastTap = 0;
        wasPinching = false;
        return;
    }

    // 더블 탭 감지
    const currentTime = Date.now();

    const tapDistance = Math.hypot(
        event.clientX - lastTapX,
        event.clientY - lastTapY
    );

    if (
        currentTime - lastTap < 300 &&
        tapDistance < 30
    ) {
        toggleZoom(event.clientX, event.clientY);
        lastTap = 0;
    } else {
        lastTap = currentTime;
        lastTapX = event.clientX;
        lastTapY = event.clientY;
    }
});


// 이미지 터치 취소
modalImage.addEventListener("pointercancel", event => {
    pointers.delete(event.pointerId);

    lastTap = 0;
    hasMoved = true;
    wasPinching = true;

    if (pointers.size === 1) {
        const remaining = [...pointers.values()][0];

        startX = remaining.x;
        startY = remaining.y;

        initialX = translateX;
        initialY = translateY;
    }
});


// 기본 이미지 드래그 방지
modalImage.addEventListener("dragstart", event => {
    event.preventDefault();
});


// 닫기 버튼
closeModal.addEventListener("click", () => {
    modal.close();
});


// 이미지 바깥 영역 클릭
modal.addEventListener("click", event => {
    if (event.target === modal) {
        modal.close();
    }
});


// 확대 상태 초기화 및 배경 스크롤 복구
modal.addEventListener("close", () => {
    resetZoom();
    document.body.classList.remove("modal-open");
});