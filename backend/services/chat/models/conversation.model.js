import mongoose  from "mongoose";
const conversationSchema=new mongoose.Schema({
    title:{
        type:String,
        default:"New Chat"
    },
    userId:{
        type:String
    },
    documentName: {
        type: String,
        default: ""
    },
    documentContext: {
        type: String,
        default: "",
        maxlength: 50000
    }
},{
    timestamps:true
})
const Conversation=mongoose.model("Conversation",conversationSchema)
export default Conversation