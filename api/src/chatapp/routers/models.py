from fastapi import APIRouter, Depends

from chatapp.agent.registry import get_catalog, get_default_model_id
from chatapp.auth import get_current_user
from chatapp.models import User
from chatapp.schemas import ModelInfo, ModelsResponse

router = APIRouter(prefix="/models", tags=["Models"])


@router.get("", response_model=ModelsResponse)
def list_models(_current_user: User = Depends(get_current_user)):
    catalog = get_catalog()
    default_model = get_default_model_id(catalog)
    return ModelsResponse(
        default_model=default_model,
        models=[ModelInfo(**item) for item in catalog],
    )
