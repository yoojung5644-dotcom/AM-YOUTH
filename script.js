
const imageButtons = document.querySelectorAll(".image-button");
const modal = document.getElementById("imageModal");
const modalImage = document.getElementById("modalImage");
const closeModal = document.getElementById("closeModal");

let scale = 1;
let translateX = 0;
let translateY = 0;

let startX = 0;
let startY = 0;
let initialX = 0;
let initialY = 0;

let isDragging = false;
let hasMoved = false;
let lastTap = 0;
let lastTapX = 0;
let lastTapY = 0;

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
    isDragging = false;
    hasMoved = false;
    lastTap = 0;
    lastTapX = 0;
    lastTapY = 0;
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
function toggleZoom(event) {
    if (scale === 1) {
        const rect = modalImage.getBoundingClientRect();

        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;

        scale = 2;

        translateX = (centerX - event.clientX) * (scale - 1);
        translateY = (centerY - event.clientY) * (scale - 1);

        updateTransform();
        limitPosition();
    } else {
        scale = 1;
        translateX = 0;
        translateY = 0;
    }

    updateTransform();
}

// 이미지 터치 시작
modalImage.addEventListener("pointerdown", event => {
    if (!event.isPrimary) return;

    startX = event.clientX;
    startY = event.clientY;

    initialX = translateX;
    initialY = translateY;

    isDragging = true;
    hasMoved = false;

    modalImage.setPointerCapture(event.pointerId);
});

// 확대된 이미지 드래그 이동
modalImage.addEventListener("pointermove", event => {
    if (!event.isPrimary || !isDragging) return;

    const moveX = event.clientX - startX;
    const moveY = event.clientY - startY;

    if (Math.abs(moveX) > 8 || Math.abs(moveY) > 8) {
        hasMoved = true;
    }

    if (!hasMoved) return;

    if (
        scale === 1 &&
        modalImage.offsetHeight <= modal.clientHeight
    ) return;

    translateX = initialX + moveX;
    translateY = initialY + moveY;

    updateTransform();
    limitPosition();
    updateTransform();
});

// 이미지 터치 종료 및 더블 탭 감지
modalImage.addEventListener("pointerup", event => {
    if (!event.isPrimary) return;

    isDragging = false;

    if (hasMoved) {
        lastTap = 0;
        return;
    }

    const currentTime = Date.now();

    const tapDistance = Math.hypot(
        event.clientX - lastTapX,
        event.clientY - lastTapY
    );

    if (
        currentTime - lastTap < 300 &&
        tapDistance < 30
    ) {
        toggleZoom(event);
        lastTap = 0;
    } else {
        lastTap = currentTime;
        lastTapX = event.clientX;
        lastTapY = event.clientY;
    }
});

// 이미지 터치 취소
modalImage.addEventListener("pointercancel", () => {
    isDragging = false;
    lastTap = 0;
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
