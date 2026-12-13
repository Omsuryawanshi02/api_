from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

weather_data = {
    "delhi": {"temperature": 32, "condition": "sunny", "humidity": 40},
    "nashik": {"temperature": 24, "condition": "clear", "humidity": 29},
    "mumbai": {"temperature": 29, "condition": "humid", "humidity": 80},
}


@app.get("/")
def home():
    return {"message": "weather API is running"}


@app.get("/weather/{city}")
def get_weather(city: str):
    data = weather_data.get(city.lower())
    if data is None:
        raise HTTPException(status_code=404, detail="city not found")
    return {"city": city.title(), **data}
