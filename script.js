
const imageButtons = document.querySelectorAll(".image-button");
const modal = document.getElementById("imageModal");
const modalImage = document.getElementById("modalImage");
const closeModal = document.getElementById("closeModal");

const MIN_SCALE = 1;
const MAX_SCALE = 5;
const DOUBLE_TAP_SCALE = 2;

let scale = 1;
let translateX = 0;
let translateY = 0;

let startX = 0;
let startY = 0;
let initialX = 0;
let initialY = 0;

let hasMoved = false;
let wasPinching = false;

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

    const centerX = rect.left + rect.width / 2 - translateX;
    const centerY = rect.top + rect.height / 2 - translateY;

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
    updateTransform();
    limitPosition();
    updateTransform();
}

// 주보 이미지 확대 화면 열기
imageButtons.forEach(button => {
    button.addEventListener("click", () => {
        const image = button.querySelector("img");

        modalImage.src = image.src;
        modalImage.alt = image.alt;

        resetZoom();
        modal.showModal();
        document.body.classList.add("modal-open");
    });
});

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

        if (
            scale === MIN_SCALE &&
            modalImage.offsetHeight <= modal.clientHeight
        ) {
            translateX = 0;
            translateY = 0;
        }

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

    if (
        scale === MIN_SCALE &&
        modalImage.offsetHeight <= modal.clientHeight
    ) return;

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
