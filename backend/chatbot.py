import os
from time import perf_counter

import requests
from dotenv import load_dotenv

load_dotenv()

ACCOUNT_ID = os.getenv("CLOUDFLARE_ACCOUNT_ID")
API_TOKEN = os.getenv("CLOUDFLARE_API_TOKEN")
MODEL = os.getenv("CLOUDFLARE_MODEL")

if not all((ACCOUNT_ID, API_TOKEN, MODEL)):
    raise ValueError("Missing required Cloudflare environment variables.")

API_URL = (
    f"https://api.cloudflare.com/client/v4/accounts/"
    f"{ACCOUNT_ID}/ai/run/{MODEL}"
)

HEADERS = {
    "Authorization": f"Bearer {API_TOKEN}",
    "Content-Type": "application/json",
}


def parse_response(data: dict) -> dict:
    if not data.get("success"):
        raise ValueError("Cloudflare reported an unsuccessful request.")

    result = data.get("result") or {}
    answer = result.get("response")

    if not isinstance(answer, str) or not answer.strip():
        raise ValueError("Cloudflare returned no text.")

    usage = result.get("usage") or {}

    return {
        "answer": answer.strip(),
        "model": result.get("model"),
        "input_tokens": usage.get("prompt_tokens"),
        "output_tokens": usage.get("completion_tokens"),
        "total_tokens": usage.get("total_tokens"),
        "neurons": usage.get("neurons")
    }


def ask_model(question: str) -> dict:
    question = question.strip()

    if not question:
        raise ValueError("Question cannot be empty.")

    payload = {
        "messages": [
            {
                "role": "user",
                "content": question,
            }
        ]
    }

    start = perf_counter()

    response = requests.post(
        API_URL,
        headers=HEADERS,
        json=payload,
        timeout=30,
    )

    response.raise_for_status()

    result = parse_response(response.json())

    result["response_time_ms"] = round(
        (perf_counter() - start) * 1000
    )

    return result


if __name__ == "__main__":
    from pprint import pprint

    question = input("You: ")

    try:
        result = ask_model(question)
        pprint(result)

    except requests.Timeout:
        print("Error: The request timed out.")

    except requests.HTTPError as error:
        print(f"HTTP error: {error.response.status_code}")

    except requests.RequestException:
        print("Error: Could not communicate with Cloudflare.")

    except ValueError as error:
        print(f"Error: {error}")
