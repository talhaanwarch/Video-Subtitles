"""
Langfuse client module for managing system prompts.

This module provides functionality to fetch system prompts from Langfuse
instead of using hardcoded prompts in the codebase.
"""

import os
from typing import Optional
from dotenv import load_dotenv
from langfuse import Langfuse
from core.utils.logger import logger

load_dotenv()

# Initialize Langfuse client
_langfuse_client: Optional[Langfuse] = None


def get_langfuse_client() -> Optional[Langfuse]:
    """Get or initialize Langfuse client."""
    global _langfuse_client
    
    if _langfuse_client is not None:
        return _langfuse_client
    
    # Get credentials from environment
    public_key = os.environ.get("LANGFUSE_PUBLIC_KEY")
    secret_key = os.environ.get("LANGFUSE_SECRET_KEY")
    host = os.environ.get("LANGFUSE_HOST", "https://cloud.langfuse.com")
    
    if not public_key or not secret_key:
        logger.error("Langfuse credentials not found. Please set LANGFUSE_PUBLIC_KEY and LANGFUSE_SECRET_KEY environment variables.")
        return None
    
    try:
        # Initialize Langfuse client
        # Use public_key and secret_key for authentication
        _langfuse_client = Langfuse(
            public_key=public_key,
            secret_key=secret_key,
            host=host
        )
        logger.info("Langfuse client initialized successfully")
        return _langfuse_client
    except Exception as e:
        logger.error(f"Failed to initialize Langfuse client: {e}")
        return None


def get_prompt(
    prompt_name: str,
    variables: Optional[dict] = None
) -> str:
    """
    Fetch a text prompt from Langfuse by name.
    
    Args:
        prompt_name: Name of the prompt in Langfuse
        variables: Optional variables to substitute in the prompt template
        
    Returns:
        The compiled prompt string from Langfuse
        
    Raises:
        ValueError: If Langfuse client is not initialized or prompt cannot be fetched
    """
    client = get_langfuse_client()
    
    if client is None:
        raise ValueError(f"Langfuse client not initialized. Please set LANGFUSE_PUBLIC_KEY and LANGFUSE_SECRET_KEY environment variables.")
    
    try:
        # Fetch prompt from Langfuse
        # Langfuse SDK's get_prompt returns a Prompt object
        prompt_obj = client.get_prompt(prompt_name)
        
        if prompt_obj is None:
            raise ValueError(f"Prompt '{prompt_name}' not found in Langfuse. Please create it in your Langfuse dashboard.")
        
        # Compile prompt with variables if provided
        # The compile method accepts keyword arguments
        if variables:
            # Convert dict to keyword arguments for compile
            compiled = prompt_obj.compile(**variables)
        else:
            compiled = prompt_obj.compile()
        
        # For text prompts, compiled result should be a string
        if isinstance(compiled, str):
            logger.debug(f"Successfully fetched text prompt '{prompt_name}' from Langfuse")
            return compiled
        else:
            raise ValueError(f"Prompt '{prompt_name}' is not a text prompt. Expected string, got {type(compiled)}")
            
    except ValueError:
        # Re-raise ValueError exceptions
        raise
    except Exception as e:
        raise ValueError(f"Failed to fetch prompt '{prompt_name}' from Langfuse: {e}")



