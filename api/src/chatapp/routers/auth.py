from pydantic import BaseModel, EmailStr, Field
from fastapi import APIRouter, Depends, HTTPException, status

from chatapp.auth import hash_password, verify_password, create_access_tokken, get_current_user