import api from "../api/api";

export async function downloadAsset(asset) {
  const response = await api.get(
    `/assets/${asset.sampleId}/download`,
    {
      responseType: "blob"
    }
  );

  const blobUrl = window.URL.createObjectURL(
    new Blob([response.data])
  );

  const link = document.createElement("a");

  link.href = blobUrl;
  link.download =
    asset.originalFilename || `${asset.title}.wav`;

  document.body.appendChild(link);
  link.click();

  link.remove();

  window.URL.revokeObjectURL(blobUrl);
}