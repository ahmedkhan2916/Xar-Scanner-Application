// import React, { useEffect, useState } from 'react';
// import { ActivityIndicator, FlatList, Text, View } from 'react-native';
// import axios from "axios";




// const get_Sticker_Data = async () =>{


//     const [stickerData,setStickerData]=useState("Hello Ahmed")

//     console.log("hello world......com")

//     const url="http://127.0.0.1:8000/api/sticker/detect";

//     const payload={

//             file:"C:\Users\Amreen\OneDrive\Desktop\New folder (2)\XARENA PROJECT\xar-scanner-app\xar-data-capture\src\api\Genuine_xar_test19_Server_Test.jpg",
//     }


//     try{

//         const response=await axios.post(url,payload);






//     }
//     catch(err){

//         console.error("Error fetching sticker data:", err);
//     }


  

// }


// export default get_Sticker_Data;









import axios from "axios";         

const API_URL = "http://127.0.0.1:8000/api/sticker/detect";

//fix the latest bug which is coming from network side:

const get_Sticker_Data = async (imagePath: string) => {


    try {
        console.log("Loading test image:", imagePath);

        // Load the image from the Expo Web public folder
        const imageResponse = await fetch(imagePath);

        if (!imageResponse.ok) {
            throw new Error("Could not load test image");
        }

        const imageBlob = await imageResponse.blob();

        const formData = new FormData();

        formData.append(
            "file",
            imageBlob,
            imagePath
        );

        // Send image to FastAPI
        const response = await axios.post(
            API_URL,
            formData,
            {
                timeout: 60000,
            }
        );

        console.log("XAR SERVER RESPONSE:", response.data);

        return response.data;

    } catch (error: any) {
        console.error(
            "XAR TEST ERROR:",
            error.response?.data || error.message
        );

        throw error;
    }
};

export default get_Sticker_Data;
