const bulletin = document.getElementById("bulletin");
const modal = document.getElementById("imageModal");
const modalImage = document.getElementById("modalImage");
const closeModal = document.getElementById("closeModal");

// Notion에서 주보 불러오기
async function loadBulletin() {
    try {
        const response = await fetch("/api/bulletin", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("주보 불러오기 실패");
        }

        const data = await response.json();

        bulletin.innerHTML = "";

        if (!data.images || data.images.length === 0) {
            bulletin.textContent = "등록된 주보가 없습니다.";
            return;
        }

        data.images.forEach((url, index) => {
            const button = document.createElement("button");
            button.className = "image-button";
            button.type = "button";

            const image = document.createElement("img");
            image.src = url;
            image.alt = `주보 ${index + 1}`;

            button.appendChild(image);
            bulletin.appendChild(button);

            // 주보 이미지를 클릭하면 확대
            button.addEventListener("click", () => {
                modalImage.src = image.src;
                modalImage.alt = image.alt;

                modal.showModal();
                document.body.classList.add("modal-open");
            });
        });

    } catch (error) {
        bulletin.textContent = "주보를 불러오지 못했습니다. 잠시 후 다시 접속해 주세요.";
        console.error(error);
    }
}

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

// 홈페이지 접속 시 주보 불러오기
loadBulletin();