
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

// 더블 탭 확대 및 축소
function toggleZoom() {
    if (scale === 1) {
        scale = 2;
    } else {
        scale = 1;
        translateX = 0;
        translateY = 0;
    }

    updateTransform();
}

// 이미지 터치 시작
modalImage.addEventListener("pointerdown", event => {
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
    if (!isDragging) return;

    const moveX = event.clientX - startX;
    const moveY = event.clientY - startY;

    if (Math.abs(moveX) > 8 || Math.abs(moveY) > 8) {
        hasMoved = true;
    }

    if (scale === 1 || !hasMoved) return;

    const maxX = Math.max(
        0,
        (modalImage.offsetWidth * scale - modal.clientWidth) / 2
    );

    const maxY = Math.max(
        0,
        (modalImage.offsetHeight * scale - modal.clientHeight) / 2
    );

    translateX = Math.max(
        -maxX,
        Math.min(maxX, initialX + moveX)
    );

    translateY = Math.max(
        -maxY,
        Math.min(maxY, initialY + moveY)
    );

    updateTransform();
});

// 이미지 터치 종료 및 더블 탭 감지
modalImage.addEventListener("pointerup", () => {
    isDragging = false;

    if (hasMoved) {
        lastTap = 0;
        return;
    }

    const currentTime = Date.now();

    if (currentTime - lastTap < 300) {
        toggleZoom();
        lastTap = 0;
    } else {
        lastTap = currentTime;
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
