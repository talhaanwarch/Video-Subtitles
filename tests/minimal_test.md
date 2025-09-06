#First activate ~/venv/bin/activate
# make sure for fastapi/python you should be in 
# /media/talha/work/projects/Video-Subtitles/app
# after venv activate type python main.py

# then open an other terminal and start node backend
# /media/talha/work/projects/Video-Subtitles/backend
# type npm run dev to start node server

# now login to get bearer token
```
curl --location 'http://localhost:4000/api/auth/login' \
--header 'Content-Type: application/json' \
--data-raw '{
         "email": "t1o56xudz2@osxofulk.com",
        "password": "t1o56xudz2@"
    }'
````
This will give bearer token, here is response format
```
{
    "response": {
        "user": {
        },
        "accessToken": "",
        "refreshToken": ""
    }
}
```
Use this bearer token to upload video
```
curl --location 'http://localhost:4000/api/video/upload' \
--header 'Authorization: Bearer ' \
--form 'video=@"/home/talha/Videos/ilme-alim-crytpo.mp4"' \
--form 'title="ilme alim crypto"' \
--form 'config="{\"video\":{\"input_language\":\"ur\"},
  \"audio\": {
    \"separation\": {
      \"enabled\": false
    }
  },
  \"asr\": {
    \"backend\": \"local_whisper\"
  },
  \"subtitles\": {
    \"mode\": \"burn\"
  },
  \"llm\": {
    \"enhancer\": {
      \"enabled\": false
    },
    \"translator\": {
      \"enabled\": false,
      \"target_language\": \"urdu\"
    }
  }
}"'
```
The response is
```
{
    "id": "116ae3a9-5c90-4e3a-bb45-20e10fe60600",
}
```

Use this Id to get video status
```
curl --location 'http://localhost:4000/api/video/status/9cf06dfb-5fc9-4c9f-b9e7-d474435294b3' \
--header 'Authorization: Bearer '
```

In order to check health of node backend server
```
curl --location 'http://localhost:4000/health'
```
In order to check health of python fastapi server
```
curl --location 'http://localhost:8000/health'
```