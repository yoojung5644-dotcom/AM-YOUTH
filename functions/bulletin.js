export async function onRequestGet(context) {
    const { NOTION_TOKEN, NOTION_PAGE_ID } = context.env;

    try {
        const images = [];
        let cursor;

        do {
            const url = new URL(
                `https://api.notion.com/v1/blocks/${NOTION_PAGE_ID}/children`
            );

            if (cursor) {
                url.searchParams.set("start_cursor", cursor);
            }

            const response = await fetch(url, {
                headers: {
                    "Authorization": `Bearer ${NOTION_TOKEN}`,
                    "Notion-Version": "2022-06-28"
                }
            });

            if (!response.ok) {
                throw new Error("Notion API request failed");
            }

            const data = await response.json();

            for (const block of data.results) {
                if (block.type === "image") {
                    const image = block.image;
                    const url = image[image.type]?.url;

                    if (url) images.push(url);
                }
            }

            cursor = data.has_more ? data.next_cursor : null;

        } while (cursor);

        return Response.json({ images }, {
            headers: {
                "Cache-Control": "no-store"
            }
        });

    } catch (error) {
        return Response.json(
            { error: "주보를 불러오지 못했습니다." },
            { status: 500 }
        );
    }
}