
// 주보 이미지와 확대 화면 가져오기
const imageButtons = document.querySelectorAll(".image-button");
const modal = document.getElementById("imageModal");
const modalImage = document.getElementById("modalImage");
const closeModal = document.getElementById("closeModal");

// 주보 이미지를 클릭하면 확대
imageButtons.forEach(button => {
    button.addEventListener("click", () => {
        const image = button.querySelector("img");

        modalImage.src = image.src;
        modalImage.alt = image.alt;

        modal.showModal();
        document.body.classList.add("modal-open");
    });
});

// 닫기 버튼을 누르면 확대 화면 종료
closeModal.addEventListener("click", () => {
    modal.close();
});

// 이미지 바깥 영역을 클릭하면 닫기
modal.addEventListener("click", event => {
    if (event.target === modal) {
        modal.close();
    }
});

// 확대 화면이 닫히면 스크롤 복구
modal.addEventListener("close", () => {
    document.body.classList.remove("modal-open");
});
