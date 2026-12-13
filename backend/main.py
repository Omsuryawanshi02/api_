import os
from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException


load_dotenv()

API_KEY = os.getenv("API_KEY")

app = FastAPI()

@app.get("/")
def home():
    return {"message": "Hello, the API is running"}

@app.get("/data")
def get_data(x_api_key: str = Header(None)):
    if x_api_key != API_KEY:
        raise HTTPException(status_code=401, detail="Invalid API key")

    return {"message": "This is protected data"}