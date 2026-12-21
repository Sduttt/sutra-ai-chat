from pydantic import BaseModel, EmailStr, Field


# Auth Schemas

class RegisterRequest(BaseModel):
    # TODO: Add name and age
    email: EmailStr
    password: str = Field(min_length=8)

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class ToenResponse(BaseModel):
    access_toen: str
    token_type:str = "bearer"

class UserResponse(BaseModel): 
    id: str
    email: str


#TODO: Threads schema pending