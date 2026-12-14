
const imageButtons = document.querySelectorAll(".image-button");
const modal = document.getElementById("imageModal");
const modalImage = document.getElementById("modalImage");
const closeModal = document.getElementById("closeModal");

// 주보 이미지 확대
imageButtons.forEach(button => {
    button.addEventListener("click", () => {
        const image = button.querySelector("img");

        modalImage.src = image.src;
        modalImage.alt = image.alt;

        modal.showModal();
        document.body.classList.add("modal-open");
    });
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

// 배경 스크롤 복구
modal.addEventListener("close", () => {
    document.body.classList.remove("modal-open");
});
