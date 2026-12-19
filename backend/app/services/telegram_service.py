import httpx

from app.core.config import settings


class TelegramNotifier:
    def __init__(self, token: str, chat_ids: list[str], live_seconds: int = 3600):
        self._token = token
        self.chat_ids = chat_ids
        self._live_seconds = live_seconds

    @property
    def enabled(self) -> bool:
        return bool(self._token and self.chat_ids)

    async def _call(self, method: str, payload: dict):
        """Return Telegram's result, or None on any failure."""
        url = f"https://api.telegram.org/bot{self._token}/{method}"
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                body = (await client.post(url, json=payload)).json()
        except (httpx.HTTPError, ValueError):
            return None  # never log the exception: the URL contains the bot token
        if not isinstance(body, dict) or not body.get("ok"):
            return None
        return body.get("result")

    async def send_text(self, chat: str, text: str) -> bool:
        return await self._call("sendMessage", {"chat_id": chat, "text": text}) is not None

    async def send_live_location(self, chat: str, lat: float, lon: float) -> int | None:
        result = await self._call("sendLocation", {
            "chat_id": chat, "latitude": lat, "longitude": lon, "live_period": self._live_seconds})
        return result["message_id"] if isinstance(result, dict) else None

    async def update_location(self, chat: str, message_id: int, lat: float, lon: float) -> bool:
        return await self._call("editMessageLiveLocation", {
            "chat_id": chat, "message_id": message_id, "latitude": lat, "longitude": lon}) is not None

    async def stop_location(self, chat: str, message_id: int) -> bool:
        return await self._call("stopMessageLiveLocation", {
            "chat_id": chat, "message_id": message_id}) is not None


def get_notifier() -> TelegramNotifier:
    chat_ids = [c.strip() for c in settings.telegram_chat_ids.split(",") if c.strip()]
    return TelegramNotifier(settings.telegram_bot_token, chat_ids, settings.live_seconds)
