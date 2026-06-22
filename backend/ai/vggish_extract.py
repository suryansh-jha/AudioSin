import sys
import json
import torch
from torchvggish import vggish, vggish_input

def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Audio file path is required"}))
        sys.exit(1)

    audio_path = sys.argv[1]

    try:
        model = vggish()
        model.eval()

        examples = vggish_input.wavfile_to_examples(audio_path)

        with torch.no_grad():
            embeddings = model.forward(examples)

        if isinstance(embeddings, torch.Tensor):
            if embeddings.dim() == 2:
                vector = embeddings.mean(dim=0).tolist()
            else:
                vector = embeddings.flatten().tolist()
        else:
            vector = list(embeddings)

        print(json.dumps({
            "model": "VGGISH_TORCHVGGISH",
            "type": "semantic_audio_embedding",
            "dimensions": len(vector),
            "vector": vector
        }))

    except Exception as error:
        print(json.dumps({
            "error": str(error)
        }))
        sys.exit(1)

if __name__ == "__main__":
    main()