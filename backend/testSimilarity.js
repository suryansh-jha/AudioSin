import prisma from "./src/config/prisma.js";
import { findSimilarAssets} from "./src/services/asset.service.js";



async function main() {
    const embeddedAssets = await prisma.audioAsset.findMany({
        where: {
            embedding: {
                not: null
            }
        },
        orderBy: {
            createdAt: "desc"
        }
    });

    console.log("\nEMBEDDED ASSETS FOUND:", embeddedAssets.length);

    embeddedAssets.forEach((asset, index) => {
        console.log(`${index + 1}. ${asset.title}`);
        console.log("   ID:", asset.sampleId);
        console.log("   Model:", asset.embedding?.model);
        console.log("   Dimensions:", asset.embedding?.dimensions);
    });

    if (embeddedAssets.length < 2) {
        console.log("\nUpload at least two assets with VGGish embeddings.");
        return;
    }

    const sourceAsset = embeddedAssets[0];

    console.log("\nSOURCE ASSET USED FOR TEST");
    console.log("Title:", sourceAsset.title);
    console.log("ID:", sourceAsset.sampleId);

    const results = await findSimilarAssets(sourceAsset.sampleId);

    console.log("\nSIMILARITY RESULTS");

    results.forEach((result, index) => {
        console.log(`\n${index + 1}. ${result.asset.title}`);
        console.log("ID:", result.asset.sampleId);
        console.log("Similarity:", result.similarityScore.toFixed(4));
    });
}

main()
    .catch((error) => {
        console.error("Similarity test failed:");
        console.error(error);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });