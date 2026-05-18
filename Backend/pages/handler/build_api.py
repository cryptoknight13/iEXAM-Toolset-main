import os
from openai import OpenAI

def read_message_from_file(file_path):
    # Open the text file and read its content
    with open(file_path, 'r') as file:
        content = file.read().strip()

        # Debugging: Print the content of the file
        # print(f"Content of {file_path}:")
        # print(repr(content))  # Print the content with repr to show any hidden characters

        # Return the content
        return content

def process_explanation_file(file_path):
    # Ensure it's a file and the name starts with 'explanation'
    if os.path.isfile(file_path) and os.path.basename(file_path).startswith("explanation"):
        # print(f"Processing file: {os.path.basename(file_path)}")
        message_content = read_message_from_file(file_path)

        if message_content:
            try:
                # Initialize the NVIDIA client (NVIDIA Integrate uses OpenAI-compatible SDK).
                # Key is read from NVIDIA_API_KEY env var; see .env.example.
                client = OpenAI(
                  base_url="https://integrate.api.nvidia.com/v1",
                  api_key=os.environ.get("NVIDIA_API_KEY"),
                )

                # Make the API request
                completion = client.chat.completions.create(
                    model="nvidia/llama-3.3-nemotron-super-49b-v1.5",
                    messages=[{"role":"user","content": message_content}],  # <-- Fix: use message_content
                    temperature=0.6,
                    top_p=0.95,
                    max_tokens=65536,
                    frequency_penalty=0,
                    presence_penalty=0,
                    stream=True
                )
                response_text = ""
                # Stream and print the response
                for chunk in completion:
                    if not chunk.choices:
                        continue
                    delta = chunk.choices[0].delta
                    if delta.content is not None:
                        response_text += delta.content

                return response_text

            except Exception as e:
                print(f"Error processing {file_path}: {e}")
        else:
            print(f"File {file_path} is empty or invalid.")
    else:
        print(f"File {file_path} is either invalid or doesn't start with 'explanation'.")

def process_options_file(file_path):
    # Ensure it's a file and the name starts with 'options'
    if os.path.isfile(file_path) and os.path.basename(file_path).startswith("options"):
        # print(f"Processing file: {os.path.basename(file_path)}")
        message_content = read_message_from_file(file_path)

        if message_content:
            try:
                # Initialize the NVIDIA client (NVIDIA Integrate uses OpenAI-compatible SDK).
                # Key is read from NVIDIA_API_KEY env var; see .env.example.
                client = OpenAI(
                  base_url="https://integrate.api.nvidia.com/v1",
                  api_key=os.environ.get("NVIDIA_API_KEY"),
                )

                # Make the API request
                completion = client.chat.completions.create(
                  model="nvidia/llama-3.1-nemotron-70b-instruct",
                  messages=[{"role": "user", "content": message_content}],
                  temperature=0.5,
                  top_p=1,
                  max_tokens=1024,
                  stream=True
                )

                response_text = ""
                # Stream and print the response
                for chunk in completion:
                    if not chunk.choices:
                        continue
                    delta = chunk.choices[0].delta
                    if delta.content is not None:
                        response_text += delta.content

                return response_text

            except Exception as e:
                print(f"Error processing {file_path}: {e}")
        else:
            print(f"File {file_path} is empty or invalid.")
    else:
        print(f"File {file_path} is either invalid or doesn't start with 'explanation'.")
